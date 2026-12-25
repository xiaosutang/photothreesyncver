import Foundation
import Observation
import CoreText

struct AlbumImageRef: Identifiable, Equatable, Sendable {
    var albumId: String
    var image: MediaItem
    var id: String { "\(albumId)-\(image.id)" }
}

@MainActor
@Observable
final class LibraryStore {
    let store: LocalStore
    let keychain: KeychainStore
    let sync: SyncEngine

    var albums: [Album] = []
    var folders: [FolderItem] = []
    var spaces: [SpaceItem] = Defaults.spaces
    var trash: [TrashEntry] = []
    var profile: UserProfile = .default
    var leveling: LevelingData = .default

    var themeName: String = StorageKeys.defaultThemeName
    var mode: ThemeMode = .light
    var isDeluxe = false
    var albumShape: AlbumShape = .standard
    var spaceLayout: SpaceLayout = .floating
    var gridSize: Int = StorageKeys.defaultGridSize
    var customFont = ""

    var introEnabled = StorageKeys.defaultIntroEnabled
    var introDuration = StorageKeys.defaultIntroDuration
    var appreciateDuration = StorageKeys.defaultAppreciateDuration
    var appreciateCount = StorageKeys.defaultAppreciateCount
    var appreciateShowTitle = StorageKeys.defaultAppreciateShowTitle

    var backupIncludeWebdav = true
    var webdavUrl = ""
    var webdavUser = ""
    var webdavFilename = "gallery_backup.json"
    var webdavProxy = "/api/proxy"
    var webdavPassword = ""

    var registeredFontName: String?
    var toast: String?

    @ObservationIgnored private var toastTask: Task<Void, Never>?
    @ObservationIgnored private var fontTask: Task<Void, Never>?

    init(store: LocalStore, keychain: KeychainStore, sync: SyncEngine) {
        self.store = store
        self.keychain = keychain
        self.sync = sync
        self.webdavPassword = keychain.loadWebDAVPassword()
        reloadFromStore()
    }

    var palette: ThemePalette {
        ThemeCatalog.palette(themeName: themeName, mode: mode)
    }

    var allImages: [AlbumImageRef] {
        albums.flatMap { album in
            album.images.map { AlbumImageRef(albumId: album.id, image: $0) }
        }
    }

    var imageCount: Int {
        albums.reduce(0) { $0 + $1.images.count }
    }

    func images(inSpace spaceId: String) -> [AlbumImageRef] {
        allImages.filter { ($0.image.spaceIds ?? []).contains(spaceId) }
    }

    var todayCheckedIn: Bool {
        leveling.checkInHistory.contains(DateUtils.todayLocalKey())
    }

    func reloadFromStore() {
        albums = store.decode([Album].self, for: .albums) ?? []
        folders = store.decode([FolderItem].self, for: .folders) ?? []
        spaces = store.decode([SpaceItem].self, for: .spaces) ?? Defaults.spaces
        trash = store.decode([TrashEntry].self, for: .trash) ?? []
        profile = store.decode(UserProfile.self, for: .profile) ?? .default
        leveling = store.decode(LevelingData.self, for: .leveling) ?? .default
        themeName = store.value(for: .themeName)?.stringValue ?? StorageKeys.defaultThemeName
        mode = ThemeMode(rawValue: store.value(for: .mode)?.stringValue ?? "light") ?? .light
        isDeluxe = store.value(for: .deluxe)?.boolValue ?? false
        albumShape = AlbumShape(rawValue: store.value(for: .albumShape)?.stringValue ?? "standard") ?? .standard
        spaceLayout = SpaceLayout(rawValue: store.value(for: .spaceLayout)?.stringValue ?? "float") ?? .floating
        gridSize = store.value(for: .gridSize)?.intValue ?? StorageKeys.defaultGridSize
        customFont = store.value(for: .font)?.stringValue ?? ""
        introEnabled = store.value(for: .introEnabled)?.boolValue ?? StorageKeys.defaultIntroEnabled
        introDuration = store.value(for: .introDuration)?.intValue ?? StorageKeys.defaultIntroDuration
        appreciateDuration = store.value(for: .appreciateDuration)?.intValue ?? StorageKeys.defaultAppreciateDuration
        appreciateCount = store.value(for: .appreciateCount)?.intValue ?? StorageKeys.defaultAppreciateCount
        appreciateShowTitle = store.value(for: .appreciateShowTitle)?.boolValue ?? StorageKeys.defaultAppreciateShowTitle
        backupIncludeWebdav = store.value(for: .backupIncludeWebdav)?.boolValue ?? true
        webdavUrl = store.value(for: .webdavUrl)?.stringValue ?? ""
        webdavUser = store.value(for: .webdavUser)?.stringValue ?? ""
        webdavFilename = store.value(for: .webdavFilename)?.stringValue ?? "gallery_backup.json"
        webdavProxy = store.value(for: .webdavProxy)?.stringValue ?? "/api/proxy"
        webdavPassword = keychain.loadWebDAVPassword()
        loadCustomFontIfNeeded()
    }

    func showToast(_ message: String) {
        toast = message
        toastTask?.cancel()
        toastTask = Task { [weak self] in
            try? await Task.sleep(for: .seconds(2))
            guard !Task.isCancelled else { return }
            self?.toast = nil
        }
    }

    private func persist(_ name: StorageKeyName) {
        switch name {
        case .albums: store.setEncoded(albums, for: .albums)
        case .folders: store.setEncoded(folders, for: .folders)
        case .spaces: store.setEncoded(spaces, for: .spaces)
        case .trash: store.setEncoded(trash, for: .trash)
        case .profile: store.setEncoded(profile, for: .profile)
        case .leveling: store.setEncoded(leveling, for: .leveling)
        default: break
        }
        sync.noteLocalChange()
    }

    private func setString(_ value: String, for name: StorageKeyName) {
        store.setValue(.string(value), for: name)
        sync.noteLocalChange()
    }

    private func setInt(_ value: Int, for name: StorageKeyName) {
        store.setValue(.number(Double(value)), for: name)
        sync.noteLocalChange()
    }

    private func setBool(_ value: Bool, for name: StorageKeyName) {
        store.setValue(.bool(value), for: name)
        sync.noteLocalChange()
    }

    // MARK: - Theme & settings

    func setThemeName(_ value: String) {
        themeName = value
        setString(value, for: .themeName)
    }

    func setMode(_ value: ThemeMode) {
        mode = value
        setString(value.rawValue, for: .mode)
    }

    func setIsDeluxe(_ value: Bool) {
        isDeluxe = value
        setBool(value, for: .deluxe)
    }

    func setAlbumShape(_ value: AlbumShape) {
        albumShape = value
        setString(value.rawValue, for: .albumShape)
    }

    func setSpaceLayout(_ value: SpaceLayout) {
        spaceLayout = value
        setString(value.rawValue, for: .spaceLayout)
    }

    func setGridSize(_ value: Int) {
        guard StorageKeys.gridSizes.contains(value) else { return }
        gridSize = value
        setInt(value, for: .gridSize)
    }

    func setCustomFont(_ value: String) {
        customFont = value
        setString(value, for: .font)
        loadCustomFontIfNeeded()
    }

    func setIntroEnabled(_ value: Bool) {
        introEnabled = value
        setBool(value, for: .introEnabled)
    }

    func setIntroDuration(_ value: Int) {
        let clamped = min(StorageKeys.introDurationMax, max(StorageKeys.introDurationMin, value))
        introDuration = clamped
        setInt(clamped, for: .introDuration)
    }

    func setAppreciateDuration(_ value: Int) {
        let clamped = min(StorageKeys.appreciateDurationMax, max(StorageKeys.appreciateDurationMin, value))
        appreciateDuration = clamped
        setInt(clamped, for: .appreciateDuration)
    }

    func setAppreciateCount(_ value: Int) {
        let clamped = min(StorageKeys.appreciateCountMax, max(StorageKeys.appreciateCountMin, value))
        appreciateCount = clamped
        setInt(clamped, for: .appreciateCount)
    }

    func setAppreciateShowTitle(_ value: Bool) {
        appreciateShowTitle = value
        setBool(value, for: .appreciateShowTitle)
    }

    func setBackupIncludeWebdav(_ value: Bool) {
        backupIncludeWebdav = value
        setBool(value, for: .backupIncludeWebdav)
    }

    func setWebdavUrl(_ value: String) { webdavUrl = value; setString(value, for: .webdavUrl) }
    func setWebdavUser(_ value: String) { webdavUser = value; setString(value, for: .webdavUser) }
    func setWebdavFilename(_ value: String) { webdavFilename = value; setString(value, for: .webdavFilename) }
    func setWebdavProxy(_ value: String) { webdavProxy = value; setString(value, for: .webdavProxy) }

    func setWebdavPassword(_ value: String) {
        webdavPassword = value
        keychain.saveWebDAVPassword(value)
    }

    // MARK: - Albums & folders

    @discardableResult
    func addAlbum(name: String, description: String, coverUrl: String?, folderId: String?) -> Album {
        let album = Album(
            id: "album-\(Int(Date().timeIntervalSince1970 * 1000))-\(String(UUID().uuidString.prefix(4)).lowercased())",
            name: name,
            description: description,
            images: [],
            createdAt: CloudSupport.isoNow(),
            coverUrl: coverUrl?.isEmpty == false ? coverUrl : nil,
            folderId: folderId?.isEmpty == false ? folderId : nil,
            viewSettings: nil
        )
        albums.insert(album, at: 0)
        persist(.albums)
        return album
    }

    func updateAlbum(id: String, name: String, description: String, coverUrl: String?, folderId: String?) {
        guard let index = albums.firstIndex(where: { $0.id == id }) else { return }
        albums[index].name = name
        albums[index].description = description
        albums[index].coverUrl = coverUrl?.isEmpty == false ? coverUrl : nil
        albums[index].folderId = folderId?.isEmpty == false ? folderId : nil
        persist(.albums)
    }

    func updateAlbumCover(id: String, coverUrl: String?) {
        guard let index = albums.firstIndex(where: { $0.id == id }) else { return }
        albums[index].coverUrl = coverUrl?.isEmpty == false ? coverUrl : nil
        persist(.albums)
    }

    func deleteAlbum(id: String) {
        guard let album = albums.first(where: { $0.id == id }) else { return }
        trash.insert(TrashEntry(id: TrashUtils.createTrashId(), type: "album", deletedAt: CloudSupport.isoNow(), album: album, image: nil, albumId: nil, albumName: nil), at: 0)
        albums.removeAll { $0.id == id }
        persist(.trash)
        persist(.albums)
        showToast("相册已移入回收站，30 天内可恢复")
    }

    func reorderAlbums(_ newAlbums: [Album]) {
        albums = newAlbums
        persist(.albums)
    }

    func updateAlbumViewSettings(albumId: String, mode: String, gridSize: Int) {
        guard let index = albums.firstIndex(where: { $0.id == albumId }) else { return }
        albums[index].viewSettings = AlbumViewSettings(mode: mode, gridSize: gridSize)
        persist(.albums)
    }

    @discardableResult
    func addFolder(name: String, description: String, coverUrl: String?) -> FolderItem {
        let folder = FolderItem(
            id: "folder-\(Int(Date().timeIntervalSince1970 * 1000))-\(String(UUID().uuidString.prefix(4)).lowercased())",
            name: name,
            description: description,
            coverUrl: coverUrl?.isEmpty == false ? coverUrl : nil,
            createdAt: CloudSupport.isoNow()
        )
        folders.append(folder)
        persist(.folders)
        return folder
    }

    func updateFolder(id: String, name: String, description: String, coverUrl: String?) {
        guard let index = folders.firstIndex(where: { $0.id == id }) else { return }
        folders[index].name = name
        folders[index].description = description
        folders[index].coverUrl = coverUrl?.isEmpty == false ? coverUrl : nil
        persist(.folders)
    }

    func deleteFolder(id: String) {
        folders.removeAll { $0.id == id }
        for index in albums.indices where albums[index].folderId == id {
            albums[index].folderId = nil
        }
        persist(.folders)
        persist(.albums)
        showToast("文件夹已删除，相册已移至根目录")
    }

    // MARK: - Images

    @discardableResult
    func addImage(albumId: String, url: String, title: String, description: String, tags: [String], spaceIds: [String]) -> Bool {
        guard albums.contains(where: { $0.id == albumId }) else {
            showToast("目标相册已不存在，请重新选择")
            return false
        }
        let cleanUrl = url.trimmingCharacters(in: .whitespacesAndNewlines)
        let cleanTags = tags.map { $0.trimmingCharacters(in: .whitespacesAndNewlines) }.filter { !$0.isEmpty }
        let cleanSpaces = Array(Set(spaceIds)).filter { !$0.isEmpty }
        let image = MediaItem(
            id: "image-\(Int(Date().timeIntervalSince1970 * 1000))-\(String(UUID().uuidString.prefix(4)).lowercased())",
            url: cleanUrl,
            title: title,
            description: description,
            dateAdded: CloudSupport.isoNow(),
            mediaType: Normalization.resolveMediaType(url: cleanUrl, mediaType: nil),
            tags: cleanTags,
            spaceIds: cleanSpaces.isEmpty ? nil : cleanSpaces
        )
        guard let index = albums.firstIndex(where: { $0.id == albumId }) else { return false }
        albums[index].images.insert(image, at: 0)
        persist(.albums)
        showToast(image.mediaType == "video" ? "视频添加成功" : "图片添加成功")
        addXp(2, reason: "上传图片")
        return true
    }

    @discardableResult
    func batchAddImages(albumId: String, urls: [String], spaceIds: [String]) -> Int {
        guard albums.contains(where: { $0.id == albumId }) else {
            showToast("目标相册已不存在，请重新选择")
            return 0
        }
        let cleanUrls = urls.map { $0.trimmingCharacters(in: .whitespacesAndNewlines) }.filter { !$0.isEmpty }
        guard !cleanUrls.isEmpty else { return 0 }
        let cleanSpaces = Array(Set(spaceIds)).filter { !$0.isEmpty }
        let now = CloudSupport.isoNow()
        let newImages: [MediaItem] = cleanUrls.enumerated().map { index, url in
            let filename = url.split(separator: "/").last.map { String($0).split(separator: "?").first.map(String.init) ?? String($0) } ?? ""
            let title = filename.isEmpty ? "Image \(index + 1)" : filename
            return MediaItem(
                id: "image-\(Int(Date().timeIntervalSince1970 * 1000))-\(index)-\(String(UUID().uuidString.prefix(3)).lowercased())",
                url: url,
                title: title,
                description: "",
                dateAdded: now,
                mediaType: Normalization.resolveMediaType(url: url, mediaType: nil),
                tags: nil,
                spaceIds: cleanSpaces.isEmpty ? nil : cleanSpaces
            )
        }
        guard let albumIndex = albums.firstIndex(where: { $0.id == albumId }) else { return 0 }
        albums[albumIndex].images.insert(contentsOf: newImages, at: 0)
        persist(.albums)
        showToast("成功批量添加 \(cleanUrls.count) 个媒体文件")
        addXp(cleanUrls.count * 2, reason: "上传图片")
        return cleanUrls.count
    }

    @discardableResult
    func updateImage(albumId: String, imageId: String, title: String, description: String, url: String, tags: [String], spaceIds: [String]) -> Bool {
        guard let albumIndex = albums.firstIndex(where: { $0.id == albumId }),
              let imageIndex = albums[albumIndex].images.firstIndex(where: { $0.id == imageId }) else {
            return false
        }
        let cleanUrl = url.trimmingCharacters(in: .whitespacesAndNewlines)
        let existing = albums[albumIndex].images[imageIndex]
        let cleanTags = tags.map { $0.trimmingCharacters(in: .whitespacesAndNewlines) }.filter { !$0.isEmpty }
        let cleanSpaces = Array(Set(spaceIds)).filter { !$0.isEmpty }
        let newMediaType: String
        if cleanUrl == existing.url {
            newMediaType = existing.mediaType ?? Normalization.resolveMediaType(url: existing.url, mediaType: nil)
        } else {
            newMediaType = Normalization.resolveMediaType(url: cleanUrl, mediaType: nil)
        }
        albums[albumIndex].images[imageIndex].title = title
        albums[albumIndex].images[imageIndex].description = description
        albums[albumIndex].images[imageIndex].url = cleanUrl
        albums[albumIndex].images[imageIndex].mediaType = newMediaType
        albums[albumIndex].images[imageIndex].tags = cleanTags
        albums[albumIndex].images[imageIndex].spaceIds = cleanSpaces.isEmpty ? nil : cleanSpaces
        persist(.albums)
        return true
    }

    @discardableResult
    func deleteImages(albumId: String, imageIds: [String]) -> Int {
        guard let album = albums.first(where: { $0.id == albumId }) else {
            showToast("未找到可删除的媒体")
            return 0
        }
        let ids = Set(imageIds)
        let imagesToDelete = album.images.filter { ids.contains($0.id) }
        guard !imagesToDelete.isEmpty else {
            showToast("未找到可删除的媒体")
            return 0
        }
        let deletedAt = CloudSupport.isoNow()
        let newEntries = imagesToDelete.map { image in
            TrashEntry(
                id: TrashUtils.createTrashId(),
                type: "image",
                deletedAt: deletedAt,
                album: nil,
                image: image,
                albumId: album.id,
                albumName: album.name
            )
        }
        trash.insert(contentsOf: newEntries, at: 0)
        if let albumIndex = albums.firstIndex(where: { $0.id == albumId }) {
            albums[albumIndex].images.removeAll { ids.contains($0.id) }
        }
        persist(.trash)
        persist(.albums)
        showToast("已删除 \(imagesToDelete.count) 项，已移入回收站")
        return imagesToDelete.count
    }

    @discardableResult
    func moveImages(sourceAlbumId: String, targetAlbumId: String, imageIds: [String]) -> Int {
        guard sourceAlbumId != targetAlbumId else { return 0 }
        guard let source = albums.first(where: { $0.id == sourceAlbumId }),
              let target = albums.first(where: { $0.id == targetAlbumId }) else {
            showToast("目标相册已不存在")
            return 0
        }
        let ids = Set(imageIds)
        let targetIds = Set(target.images.map(\.id))
        let imagesToMove = source.images.filter { ids.contains($0.id) && !targetIds.contains($0.id) }
        guard !imagesToMove.isEmpty else { return 0 }
        let movingIds = Set(imagesToMove.map(\.id))
        if let sourceIndex = albums.firstIndex(where: { $0.id == sourceAlbumId }) {
            albums[sourceIndex].images.removeAll { movingIds.contains($0.id) }
        }
        if let targetIndex = albums.firstIndex(where: { $0.id == targetAlbumId }) {
            albums[targetIndex].images.insert(contentsOf: imagesToMove, at: 0)
        }
        persist(.albums)
        showToast("成功移动 \(imagesToMove.count) 张图片")
        return imagesToMove.count
    }

    // MARK: - Spaces

    @discardableResult
    func addSpace(name: String, description: String, coverUrl: String?, accent: String?) -> SpaceItem {
        let space = SpaceItem(
            id: "space-\(Int(Date().timeIntervalSince1970 * 1000))-\(String(UUID().uuidString.prefix(4)).lowercased())",
            name: name,
            description: description,
            coverUrl: coverUrl?.isEmpty == false ? coverUrl : nil,
            accent: accent?.isEmpty == false ? accent : nil,
            isSystem: false,
            createdAt: CloudSupport.isoNow()
        )
        spaces.append(space)
        persist(.spaces)
        showToast("空间创建成功")
        return space
    }

    func updateSpace(id: String, name: String, description: String, coverUrl: String?, accent: String?) {
        guard let index = spaces.firstIndex(where: { $0.id == id }) else { return }
        spaces[index].name = name
        spaces[index].description = description
        spaces[index].coverUrl = coverUrl?.isEmpty == false ? coverUrl : nil
        if let accent, !accent.isEmpty {
            spaces[index].accent = accent
        }
        persist(.spaces)
        showToast("空间更新成功")
    }

    func deleteSpace(id: String) {
        guard let target = spaces.first(where: { $0.id == id }) else { return }
        if target.isSystem == true {
            showToast("默认空间不能删除")
            return
        }
        spaces.removeAll { $0.id == id }
        for albumIndex in albums.indices {
            for imageIndex in albums[albumIndex].images.indices {
                if var ids = albums[albumIndex].images[imageIndex].spaceIds, ids.contains(id) {
                    ids.removeAll { $0 == id }
                    albums[albumIndex].images[imageIndex].spaceIds = ids.isEmpty ? nil : ids
                }
            }
        }
        for entryIndex in trash.indices {
            if trash[entryIndex].type == "image" {
                if var image = trash[entryIndex].image, var ids = image.spaceIds, ids.contains(id) {
                    ids.removeAll { $0 == id }
                    image.spaceIds = ids.isEmpty ? nil : ids
                    trash[entryIndex].image = image
                }
            } else if trash[entryIndex].type == "album" {
                if var album = trash[entryIndex].album {
                    for imageIndex in album.images.indices {
                        if var ids = album.images[imageIndex].spaceIds, ids.contains(id) {
                            ids.removeAll { $0 == id }
                            album.images[imageIndex].spaceIds = ids.isEmpty ? nil : ids
                        }
                    }
                    trash[entryIndex].album = album
                }
            }
        }
        persist(.spaces)
        persist(.albums)
        persist(.trash)
        showToast("空间 \"\(target.name)\" 已删除")
    }

    func removeImageFromSpace(spaceId: String, albumId: String, imageId: String) {
        guard let albumIndex = albums.firstIndex(where: { $0.id == albumId }),
              let imageIndex = albums[albumIndex].images.firstIndex(where: { $0.id == imageId }) else { return }
        if var ids = albums[albumIndex].images[imageIndex].spaceIds, ids.contains(spaceId) {
            ids.removeAll { $0 == spaceId }
            albums[albumIndex].images[imageIndex].spaceIds = ids.isEmpty ? nil : ids
            persist(.albums)
        }
        showToast("已从空间移除，原相册中的媒体仍然保留")
    }

    // MARK: - Trash

    func restoreTrash(id: String) {
        guard let entry = trash.first(where: { $0.id == id }) else { return }

        if entry.type == "album", let albumEntry = entry.album {
            if let existingIndex = albums.firstIndex(where: { $0.id == albumEntry.id }) {
                let existingIds = Set(albums[existingIndex].images.map(\.id))
                let missing = albumEntry.images.filter { !existingIds.contains($0.id) }
                if !missing.isEmpty {
                    albums[existingIndex].images.insert(contentsOf: missing, at: 0)
                    persist(.albums)
                }
            } else {
                var restored = albumEntry
                if let folderId = restored.folderId, !folders.contains(where: { $0.id == folderId }) {
                    restored.folderId = nil
                }
                albums.insert(restored, at: 0)
                persist(.albums)
            }
            trash.removeAll { $0.id == id }
            persist(.trash)
            showToast("相册已恢复")
            return
        }

        guard let image = entry.image else { return }

        if let albumEntry = trash.first(where: { $0.type == "album" && $0.album?.id == entry.albumId })?.album {
            if let existingIndex = albums.firstIndex(where: { $0.id == albumEntry.id }) {
                let existingIds = Set(albums[existingIndex].images.map(\.id))
                let additions = ([image] + albumEntry.images).filter { existingIds.contains($0.id) == false }
                if !additions.isEmpty {
                    albums[existingIndex].images.insert(contentsOf: additions, at: 0)
                    persist(.albums)
                }
            } else {
                var restored = albumEntry
                if !restored.images.contains(where: { $0.id == image.id }) {
                    restored.images.insert(image, at: 0)
                }
                if let folderId = restored.folderId, !folders.contains(where: { $0.id == folderId }) {
                    restored.folderId = nil
                }
                albums.insert(restored, at: 0)
                persist(.albums)
            }
            let albumTrashId = trash.first(where: { $0.type == "album" && $0.album?.id == entry.albumId })?.id
            trash.removeAll { $0.id == id || $0.id == albumTrashId }
            persist(.trash)
            showToast("原相册和媒体已恢复")
            return
        }

        if let originalAlbum = albums.first(where: { $0.id == entry.albumId }) {
            if let albumIndex = albums.firstIndex(where: { $0.id == originalAlbum.id }),
               !albums[albumIndex].images.contains(where: { $0.id == image.id }) {
                albums[albumIndex].images.insert(image, at: 0)
                persist(.albums)
            }
            trash.removeAll { $0.id == id }
            persist(.trash)
            showToast("媒体已恢复到原相册")
            return
        }

        if let uncategorizedIndex = albums.firstIndex(where: { $0.name == "未分类" }) {
            if !albums[uncategorizedIndex].images.contains(where: { $0.id == image.id }) {
                albums[uncategorizedIndex].images.insert(image, at: 0)
                persist(.albums)
            }
        } else {
            let restored = Album(
                id: "album-\(Int(Date().timeIntervalSince1970 * 1000))",
                name: "未分类",
                description: "从回收站恢复的媒体",
                images: [image],
                createdAt: CloudSupport.isoNow(),
                coverUrl: nil,
                folderId: nil,
                viewSettings: nil
            )
            albums.insert(restored, at: 0)
            persist(.albums)
        }
        trash.removeAll { $0.id == id }
        persist(.trash)
        showToast("原相册已不存在，媒体已恢复到「未分类」")
    }

    func permanentlyDeleteTrash(id: String) {
        trash.removeAll { $0.id == id }
        persist(.trash)
        showToast("已永久删除")
    }

    func emptyTrash() {
        trash.removeAll()
        persist(.trash)
        showToast("回收站已清空")
    }

    func purgeExpiredTrash() {
        let result = TrashUtils.purgeExpired(trash)
        if result.removed > 0 {
            trash = result.trash
            persist(.trash)
        }
    }

    // MARK: - Profile & leveling

    func updateProfile(_ next: UserProfile) {
        profile = next
        persist(.profile)
    }

    func addXp(_ amount: Int, reason: String) {
        let today = DateUtils.todayLocalKey()
        if reason == "每日签到" && leveling.checkInHistory.contains(today) {
            showToast("今天已经签过到了哦")
            return
        }
        if reason == "每日登录" && leveling.lastLoginDate == today {
            return
        }
        let dailyXpToday = leveling.lastLoginDate == today ? leveling.dailyXpGained : 0
        if dailyXpToday >= 50 {
            if reason != "每日登录" {
                showToast("今日经验已达上限！")
            }
            if leveling.lastLoginDate != today {
                leveling.lastLoginDate = today
                leveling.dailyXpGained = 0
                persist(.leveling)
            }
            return
        }
        let xpToAdd = min(amount, 50 - dailyXpToday)
        if xpToAdd <= 0 {
            if leveling.lastLoginDate != today {
                leveling.lastLoginDate = today
                leveling.dailyXpGained = 0
                persist(.leveling)
            }
            return
        }
        showToast("获得 \(xpToAdd) 点经验 (\(reason))")
        let entry = XpHistoryEntry(timestamp: CloudSupport.isoNow(), reason: reason, amount: xpToAdd)
        var newCheckInHistory = leveling.checkInHistory
        if reason == "每日签到" {
            newCheckInHistory.append(today)
        }
        leveling = LevelingData(
            totalXp: leveling.totalXp + xpToAdd,
            checkInHistory: Array(Set(newCheckInHistory)),
            lastLoginDate: today,
            dailyXpGained: dailyXpToday + xpToAdd,
            xpHistory: [entry] + leveling.xpHistory
        )
        persist(.leveling)
    }

    func checkIn() {
        addXp(5, reason: "每日签到")
    }

    func performDailyLoginIfNeeded() {
        let today = DateUtils.todayLocalKey()
        if leveling.lastLoginDate != today {
            addXp(10, reason: "每日登录")
        }
    }

    // MARK: - Backup & font

    func exportSnapshot(includeWebdav: Bool? = nil) -> JSONValue {
        BackupCodec.buildCurrentSnapshot(store: store, includeWebdav: includeWebdav ?? backupIncludeWebdav)
    }

    @discardableResult
    func importLocalBackup(_ raw: JSONValue) -> Bool {
        switch BackupCodec.parsePayload(raw) {
        case .failure:
            return false
        case .success(let parsed):
            BackupCodec.applySnapshot(parsed.data, store: store)
            reloadFromStore()
            sync.noteLocalChange()
            return true
        }
    }

    private func loadCustomFontIfNeeded() {
        let urlString = customFont.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !urlString.isEmpty, let url = URL(string: urlString) else {
            registeredFontName = nil
            return
        }
        fontTask?.cancel()
        fontTask = Task { [weak self] in
            guard let self else { return }
            do {
                let (data, response) = try await URLSession.shared.data(from: url)
                guard let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode) else { return }
                let tempURL = FileManager.default.temporaryDirectory
                    .appendingPathComponent("reverie-custom-font-\(UUID().uuidString)")
                try data.write(to: tempURL)
                var error: Unmanaged<CFError>?
                let registered = CTFontManagerRegisterFontsForURL(tempURL as CFURL, .process, &error)
                if registered {
                    let cfDescriptors = CTFontManagerCreateFontDescriptorsFromData(data as CFData)
                    if let descriptors = (cfDescriptors as NSArray) as? [CTFontDescriptor],
                       let first = descriptors.first,
                       let name = CTFontDescriptorCopyAttribute(first, kCTFontNameAttribute) as? String {
                        self.registeredFontName = name
                    }
                }
            } catch {
                self.registeredFontName = nil
            }
        }
    }
}
