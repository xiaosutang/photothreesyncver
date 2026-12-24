import XCTest
@testable import Reverie

@MainActor
final class ReverieCoreTests: XCTestCase {
    private func makeLibrary() -> (LibraryStore, LocalStore, KeychainStore) {
        let store = LocalStore(fileURL: nil)
        let keychain = KeychainStore(inMemory: true)
        let sync = SyncEngine(store: store, keychain: keychain)
        let library = LibraryStore(store: store, keychain: keychain, sync: sync)
        return (library, store, keychain)
    }

    func testParseDateInput() {
        XCTAssertEqual(DateUtils.parseDateInput("2026-12-24"), "2026-12-24")
        XCTAssertEqual(DateUtils.parseDateInput("2026年1月5日"), "2026-01-05")
        XCTAssertEqual(DateUtils.parseDateInput("2026/1/5"), "2026-01-05")
        XCTAssertNil(DateUtils.parseDateInput("2026-13-40"))
        XCTAssertNil(DateUtils.parseDateInput("abc"))
    }

    func testCheckinStreaks() {
        let today = DateUtils.todayLocalKey()
        let yesterday = DateUtils.yesterdayLocalKey()
        let result = DateUtils.calculateCheckinStreaks([today, yesterday, today])
        XCTAssertEqual(result.total, 2)
        XCTAssertEqual(result.consecutive, 2)

        let yesterdayOnly = DateUtils.calculateCheckinStreaks([yesterday])
        XCTAssertEqual(yesterdayOnly.total, 1)
        XCTAssertEqual(yesterdayOnly.consecutive, 1)

        let empty = DateUtils.calculateCheckinStreaks([])
        XCTAssertEqual(empty.total, 0)
        XCTAssertEqual(empty.consecutive, 0)
    }

    func testMediaFiltering() {
        let now = "2026-12-24T10:00:00.000Z"
        let old = "2026-12-01T10:00:00.000Z"
        let image = MediaItem(id: "1", url: "https://example.com/a.jpg", title: "a", description: "", dateAdded: now, mediaType: "image", tags: ["风景", "蓝色"], spaceIds: nil)
        let video = MediaItem(id: "2", url: "https://example.com/b.mp4", title: "b", description: "", dateAdded: old, mediaType: "video", tags: ["风景"], spaceIds: nil)

        var filter = MediaFilterState.default
        filter.type = .video
        XCTAssertEqual(MediaFiltering.apply([image, video], filter: filter).map(\.id), ["2"])

        filter = MediaFilterState.default
        filter.selectedTags = ["风景", "蓝色"]
        XCTAssertEqual(MediaFiltering.apply([image, video], filter: filter).map(\.id), ["1"])

        filter = MediaFilterState.default
        filter.dateMode = "single"
        filter.dateSingle = "2026-12-24"
        XCTAssertEqual(MediaFiltering.apply([image, video], filter: filter).map(\.id), ["1"])
    }

    func testTrashUtils() {
        let deletedAt = ISO8601DateFormatter().string(from: Date())
        let entry = TrashEntry(id: "t1", type: "image", deletedAt: deletedAt, album: nil, image: nil, albumId: "a1", albumName: "相册")
        XCTAssertGreaterThanOrEqual(TrashUtils.remainingDays(entry), 29)
        XCTAssertFalse(TrashUtils.isExpired(entry))

        let expiredDate = ISO8601DateFormatter().string(from: Date().addingTimeInterval(-40 * 24 * 3600))
        let expired = TrashEntry(id: "t2", type: "image", deletedAt: expiredDate, album: nil, image: nil, albumId: "a1", albumName: "相册")
        XCTAssertTrue(TrashUtils.isExpired(expired))
        let purged = TrashUtils.purgeExpired([entry, expired])
        XCTAssertEqual(purged.trash.count, 1)
        XCTAssertEqual(purged.removed, 1)
    }

    func testRecoveryServiceExcludesSensitiveKeys() {
        let (library, store, _) = makeLibrary()
        library.addAlbum(name: "相册", description: "", coverUrl: nil, folderId: nil)
        store.setRawValue(.object(["token": .string("secret")]), forKey: StorageKeys.base[.auth]!)
        store.setRawValue(.object(["session": .string("secret")]), forKey: StorageKeys.base[.accountSessions]!)
        store.setRawValue(.string("secret"), forKey: StorageKeys.base[.webdavPassword]!)
        store.setRawValue(.object(["name": .string("Alice")]), forKey: "gallery-a-u1-profile")

        let exported = RecoveryService.exportData(store: store)
        let object = exported.objectValue ?? [:]
        XCTAssertNil(object[StorageKeys.base[.auth]!])
        XCTAssertNil(object[StorageKeys.base[.accountSessions]!])
        XCTAssertNil(object[StorageKeys.base[.webdavPassword]!])
        XCTAssertNotNil(object["gallery-a-u1-profile"])
        XCTAssertNotNil(object[StorageKeys.base[.albums]!])

        _ = RecoveryService.clearLocalData(store: store)
        XCTAssertNil(store.rawValue(forKey: StorageKeys.base[.albums]!))
        XCTAssertNil(store.rawValue(forKey: "gallery-a-u1-profile"))
        XCTAssertNotNil(store.rawValue(forKey: StorageKeys.base[.auth]!))
        XCTAssertNotNil(store.rawValue(forKey: StorageKeys.base[.accountSessions]!))
    }

    func testBackupRoundTripAndLegacyArray() {
        let (library, store, _) = makeLibrary()
        let album = library.addAlbum(name: "旅行", description: "desc", coverUrl: nil, folderId: nil)
        _ = library.addImage(albumId: album.id, url: "https://example.com/a.jpg", title: "图片", description: "", tags: ["标签"], spaceIds: [])
        library.updateProfile(UserProfile(name: "Alice", signature: "hi", avatarUrl: "/a.png", id: "u1"))
        library.setThemeName("玫瑰")

        let snapshot = BackupCodec.buildCurrentSnapshot(store: store, includeWebdav: true)
        guard case .success(let result) = BackupCodec.parsePayload(snapshot) else {
            XCTFail("Snapshot should parse")
            return
        }

        let freshStore = LocalStore(fileURL: nil)
        BackupCodec.applySnapshot(result.data, store: freshStore)
        let restoredAlbums: [Album] = freshStore.decode([Album].self, for: .albums) ?? []
        XCTAssertEqual(restoredAlbums.count, 1)
        XCTAssertEqual(restoredAlbums.first?.name, "旅行")
        XCTAssertEqual(restoredAlbums.first?.images.first?.url, "https://example.com/a.jpg")
        XCTAssertEqual(freshStore.decode(UserProfile.self, for: .profile)?.name, "Alice")
        XCTAssertEqual(freshStore.value(for: .themeName)?.stringValue, "玫瑰")

        let legacy = JSONValue.array([
            .object([
                "name": .string("旧相册"),
                "images": .array([
                    .object(["url": .string("https://example.com/legacy.jpg")])
                ])
            ])
        ])
        guard case .success(let legacyParsed) = BackupCodec.parsePayload(legacy) else {
            XCTFail("Legacy array should parse")
            return
        }
        XCTAssertTrue(legacyParsed.legacyAlbumsOnly)
        BackupCodec.applySnapshot(legacyParsed.data, store: freshStore)
        XCTAssertEqual((freshStore.decode([Album].self, for: .albums) ?? []).count, 1)
    }

    func testLegacyThemeKeyMigration() {
        let store = LocalStore(fileURL: nil)
        let keys = StorageKeys.themeKeys(userId: "u1")
        store.setRawValue(.string("玫瑰"), forKey: keys.mode)
        BackupCodec.migrateLegacyAccountThemeKeys(store: store, userId: "u1")
        XCTAssertEqual(store.rawValue(forKey: keys.themeName)?.stringValue, "玫瑰")
        XCTAssertNil(store.rawValue(forKey: keys.mode))
    }

    func testLibraryMutationsAndXP() {
        let (library, _, _) = makeLibrary()
        let album = library.addAlbum(name: "相册", description: "", coverUrl: nil, folderId: nil)
        XCTAssertEqual(library.albums.count, 1)

        XCTAssertTrue(library.addImage(albumId: album.id, url: "https://example.com/1.jpg", title: "1", description: "", tags: [], spaceIds: []))
        XCTAssertEqual(library.albums.first?.images.count, 1)
        XCTAssertEqual(library.leveling.totalXp, 2)

        let batch = library.batchAddImages(albumId: album.id, urls: ["https://example.com/2.jpg", "https://example.com/3.mp4"], spaceIds: [])
        XCTAssertEqual(batch, 2)
        XCTAssertEqual(library.albums.first?.images.count, 3)
        XCTAssertEqual(library.leveling.totalXp, 6)

        library.addXp(100, reason: "上传图片")
        XCTAssertEqual(library.leveling.totalXp, 50)
        XCTAssertEqual(library.leveling.dailyXpGained, 50)
        library.addXp(5, reason: "每日签到")
        XCTAssertEqual(library.leveling.totalXp, 50)
        XCTAssertTrue(library.leveling.checkInHistory.isEmpty)

        let imageId = library.albums.first?.images.first?.id ?? ""
        XCTAssertEqual(library.deleteImages(albumId: album.id, imageIds: [imageId]), 1)
        XCTAssertEqual(library.albums.first?.images.count, 2)
        XCTAssertEqual(library.trash.count, 1)
        library.restoreTrash(id: library.trash[0].id)
        XCTAssertEqual(library.albums.first?.images.count, 3)
        XCTAssertTrue(library.trash.isEmpty)
    }

    func testCheckInAndDailyLogin() {
        let (library, _, _) = makeLibrary()
        library.checkIn()
        XCTAssertEqual(library.leveling.totalXp, 5)
        XCTAssertEqual(library.leveling.checkInHistory.count, 1)
        library.checkIn()
        XCTAssertEqual(library.leveling.totalXp, 5)
        XCTAssertEqual(library.leveling.checkInHistory.count, 1)

        let (second, _, _) = makeLibrary()
        second.addXp(10, reason: "每日登录")
        second.addXp(10, reason: "每日登录")
        XCTAssertEqual(second.leveling.totalXp, 10)
    }

    func testAlbumTrashAndMoveAndSpace() {
        let (library, _, _) = makeLibrary()
        let first = library.addAlbum(name: "A", description: "", coverUrl: nil, folderId: nil)
        let second = library.addAlbum(name: "B", description: "", coverUrl: nil, folderId: nil)
        _ = library.addImage(albumId: first.id, url: "https://example.com/a.jpg", title: "a", description: "", tags: [], spaceIds: [])
        let imageId = library.albums.first(where: { $0.id == first.id })?.images.first?.id ?? ""

        XCTAssertEqual(library.moveImages(sourceAlbumId: first.id, targetAlbumId: second.id, imageIds: [imageId]), 1)
        XCTAssertEqual(library.albums.first(where: { $0.id == first.id })?.images.count, 0)
        XCTAssertEqual(library.albums.first(where: { $0.id == second.id })?.images.count, 1)

        library.deleteAlbum(id: second.id)
        XCTAssertEqual(library.albums.count, 1)
        XCTAssertEqual(library.trash.count, 1)
        library.restoreTrash(id: library.trash[0].id)
        XCTAssertEqual(library.albums.count, 2)

        let space = library.addSpace(name: "测试空间", description: "", coverUrl: nil, accent: "#B86B4B")
        let targetAlbum = library.albums.first(where: { $0.name == "B" })!
        _ = library.addImage(albumId: targetAlbum.id, url: "https://example.com/b.jpg", title: "b", description: "", tags: [], spaceIds: [space.id])
        let spaceImageId = library.albums.first(where: { $0.id == targetAlbum.id })?.images.first?.id ?? ""
        library.removeImageFromSpace(spaceId: space.id, albumId: targetAlbum.id, imageId: spaceImageId)
        let updated = library.albums.first(where: { $0.id == targetAlbum.id })?.images.first(where: { $0.id == spaceImageId })
        XCTAssertNil(updated?.spaceIds)

        library.deleteSpace(id: space.id)
        XCTAssertFalse(library.spaces.contains(where: { $0.id == space.id }))
    }

    func testKeychainInMemory() {
        let keychain = KeychainStore(inMemory: true)
        let auth = AuthState(user: AuthUser(id: "u1", username: "alice"), accessToken: "a", refreshToken: "r")
        keychain.saveAuth(auth)
        XCTAssertEqual(keychain.loadAuth(), auth)
        keychain.saveSession(auth)
        XCTAssertEqual(keychain.session(for: "u1"), auth)
        keychain.saveWebDAVPassword("secret")
        XCTAssertEqual(keychain.loadWebDAVPassword(), "secret")
        keychain.saveWebDAVPassword("")
        XCTAssertEqual(keychain.loadWebDAVPassword(), "")
    }
}
