import Foundation

struct SnapshotSummary: Equatable, Sendable {
    var albums: Int
    var images: Int
    var videos: Int
    var folders: Int
    var spaces: Int
    var trash: Int
    var level: Int
    var totalXp: Int
    var checkInDays: Int
    var xpHistoryCount: Int
    var lastLoginDate: String?
    var profileName: String
    var themeName: String
    var mode: String
    var sizeBytes: Int
}

struct SnapshotFieldDiff: Equatable, Sendable, Identifiable {
    var key: String
    var label: String
    var localValue: String
    var cloudValue: String
    var status: String
    var hint: String?

    var id: String { key }
}

struct CloudCompareResult: Equatable, Sendable {
    var revision: Int
    var updatedAt: String?
    var updatedByDevice: String?
    var hasData: Bool
    var at: String
    var localSummary: SnapshotSummary
    var cloudSummary: SnapshotSummary?
    var fields: [SnapshotFieldDiff]
}

@MainActor
enum SyncDiagnostics {
    private struct Normalized {
        var albums: [Album]
        var folders: [FolderItem]
        var spaces: [SpaceItem]
        var trash: [TrashEntry]
        var profile: UserProfile
        var leveling: LevelingData
        var themeName: String
        var mode: String
        var isDeluxe: Bool
        var albumShape: String
        var spaceLayout: String
        var customFont: String
        var gridSize: Int
        var introEnabled: Bool
        var introDuration: Int
        var appreciateDuration: Int
        var appreciateCount: Int
        var appreciateShowTitle: Bool
        var backupIncludeWebdav: Bool
        var webdav: WebDAVConfig?
    }

    private static func normalize(_ snapshot: JSONValue?) -> Normalized? {
        guard let snapshot else { return nil }
        guard case .success(let parsed) = BackupCodec.parsePayload(snapshot) else { return nil }
        let data = parsed.data
        let albums = Normalization.normalizeAlbums(data["albums"])
        let folders = Normalization.normalizeFolders(data["folders"])
        let spaces = data["spaces"] != nil ? Normalization.mergeDefaultSpaces(Normalization.normalizeSpaces(data["spaces"])) : []
        let trash = Normalization.normalizeTrash(data["trash"])
        let profile = Normalization.normalizeProfile(data["profile"])
        let leveling = Normalization.normalizeLeveling(data["levelingData"])
        let webdav = data["webdav"]?.objectValue.map {
            WebDAVConfig(
                url: $0["url"]?.stringValue ?? "",
                user: $0["user"]?.stringValue ?? "",
                filename: $0["filename"]?.stringValue ?? WebDAVConfig.default.filename,
                proxy: $0["proxy"]?.stringValue ?? WebDAVConfig.default.proxy
            )
        }
        return Normalized(
            albums: albums,
            folders: folders,
            spaces: spaces,
            trash: trash,
            profile: profile,
            leveling: leveling,
            themeName: data["themeName"]?.stringValue ?? StorageKeys.defaultThemeName,
            mode: data["mode"]?.stringValue ?? "light",
            isDeluxe: data["isDeluxe"]?.boolValue ?? false,
            albumShape: data["albumShape"]?.stringValue ?? AlbumShape.standard.rawValue,
            spaceLayout: data["spaceLayout"]?.stringValue ?? SpaceLayout.floating.rawValue,
            customFont: data["customFont"]?.stringValue ?? "",
            gridSize: data["gridSize"]?.intValue ?? StorageKeys.defaultGridSize,
            introEnabled: data["introEnabled"]?.boolValue ?? StorageKeys.defaultIntroEnabled,
            introDuration: data["introDuration"]?.intValue ?? StorageKeys.defaultIntroDuration,
            appreciateDuration: data["appreciateDuration"]?.intValue ?? StorageKeys.defaultAppreciateDuration,
            appreciateCount: data["appreciateCount"]?.intValue ?? StorageKeys.defaultAppreciateCount,
            appreciateShowTitle: data["appreciateShowTitle"]?.boolValue ?? StorageKeys.defaultAppreciateShowTitle,
            backupIncludeWebdav: data["backupIncludeWebdav"]?.boolValue ?? true,
            webdav: webdav
        )
    }

    private static func mediaCounts(_ albums: [Album]) -> (images: Int, videos: Int) {
        var images = 0
        var videos = 0
        for album in albums {
            for image in album.images {
                if Normalization.resolveMediaType(url: image.url, mediaType: image.mediaType.map { .string($0) }) == "video" {
                    videos += 1
                } else {
                    images += 1
                }
            }
        }
        return (images, videos)
    }

    static func summarize(_ snapshot: JSONValue?) -> SnapshotSummary? {
        guard let data = normalize(snapshot), let snapshot else { return nil }
        let counts = mediaCounts(data.albums)
        let level = Leveling.calculateLevel(data.leveling.totalXp).level
        return SnapshotSummary(
            albums: data.albums.count,
            images: counts.images,
            videos: counts.videos,
            folders: data.folders.count,
            spaces: data.spaces.count,
            trash: data.trash.count,
            level: level,
            totalXp: data.leveling.totalXp,
            checkInDays: data.leveling.checkInHistory.count,
            xpHistoryCount: data.leveling.xpHistory.count,
            lastLoginDate: data.leveling.lastLoginDate,
            profileName: data.profile.name,
            themeName: data.themeName,
            mode: data.mode == "dark" ? "深色" : "浅色",
            sizeBytes: snapshot.canonicalString.utf8.count
        )
    }

    private static func compareNumbers(_ local: Int, _ cloud: Int, _ localLabel: String, _ cloudLabel: String) -> String? {
        guard local != cloud else { return nil }
        return local > cloud ? localLabel : cloudLabel
    }

    static func compare(local: JSONValue, cloud: JSONValue?) -> [SnapshotFieldDiff] {
        guard let localData = normalize(local) else { return [] }
        let cloudData = normalize(cloud)
        let localCounts = mediaCounts(localData.albums)

        func diff(_ key: String, _ label: String, _ localValue: String, _ cloudValue: String?, _ same: Bool, _ hint: String? = nil) -> SnapshotFieldDiff {
            if cloudValue == nil {
                return SnapshotFieldDiff(key: key, label: label, localValue: localValue, cloudValue: "云端无数据", status: "different", hint: nil)
            }
            return SnapshotFieldDiff(
                key: key,
                label: label,
                localValue: localValue,
                cloudValue: cloudValue ?? "",
                status: same ? "same" : "different",
                hint: same ? nil : hint
            )
        }

        var fields: [SnapshotFieldDiff] = []
        fields.append(diff(
            "albums",
            "相册与媒体",
            "\(localData.albums.count) 个相册 · \(localCounts.images) 图 · \(localCounts.videos) 视频",
            cloudData.map { data in
                let counts = mediaCounts(data.albums)
                return "\(data.albums.count) 个相册 · \(counts.images) 图 · \(counts.videos) 视频"
            },
            cloudData.map { $0.albums == localData.albums } ?? false,
            cloudData.flatMap { data in
                let cloudCounts = mediaCounts(data.albums)
                return compareNumbers(localCounts.images + localCounts.videos, cloudCounts.images + cloudCounts.videos, "本机媒体更多", "云端媒体更多")
            }
        ))
        fields.append(diff("folders", "文件夹", "\(localData.folders.count) 个", cloudData.map { "\($0.folders.count) 个" }, cloudData.map { $0.folders == localData.folders } ?? false, cloudData.flatMap { compareNumbers(localData.folders.count, $0.folders.count, "本机更多", "云端更多") }))
        fields.append(diff("spaces", "空间", "\(localData.spaces.count) 个", cloudData.map { "\($0.spaces.count) 个" }, cloudData.map { $0.spaces == localData.spaces } ?? false, cloudData.flatMap { compareNumbers(localData.spaces.count, $0.spaces.count, "本机更多", "云端更多") }))
        fields.append(diff("trash", "回收站", "\(localData.trash.count) 项", cloudData.map { "\($0.trash.count) 项" }, cloudData.map { $0.trash == localData.trash } ?? false, cloudData.flatMap { compareNumbers(localData.trash.count, $0.trash.count, "本机更多", "云端更多") }))
        fields.append(diff("profile", "个人资料", localData.profile.name, cloudData.map { $0.profile.name }, cloudData.map { $0.profile == localData.profile } ?? false))

        let localLevelingText = "Lv.\(Leveling.calculateLevel(localData.leveling.totalXp).level) · \(localData.leveling.totalXp) XP · 签到 \(localData.leveling.checkInHistory.count) 天"
        fields.append(diff(
            "levelingData",
            "等级与经验",
            localLevelingText,
            cloudData.map { data in
                "Lv.\(Leveling.calculateLevel(data.leveling.totalXp).level) · \(data.leveling.totalXp) XP · 签到 \(data.leveling.checkInHistory.count) 天"
            },
            cloudData.map { $0.leveling == localData.leveling } ?? false,
            cloudData.flatMap { data -> String? in
                if data.leveling.totalXp != localData.leveling.totalXp {
                    return localData.leveling.totalXp > data.leveling.totalXp ? "本机等级更高" : "云端等级更高"
                }
                return compareNumbers(localData.leveling.checkInHistory.count, data.leveling.checkInHistory.count, "本机签到更多", "云端签到更多")
            }
        ))
        fields.append(diff("themeName", "主题配色", localData.themeName, cloudData.map { $0.themeName }, cloudData.map { $0.themeName == localData.themeName } ?? false))
        fields.append(diff("mode", "深浅模式", localData.mode == "dark" ? "深色" : "浅色", cloudData.map { $0.mode == "dark" ? "深色" : "浅色" }, cloudData.map { $0.mode == localData.mode } ?? false))
        fields.append(diff("isDeluxe", "豪华 UI", localData.isDeluxe ? "开启" : "关闭", cloudData.map { $0.isDeluxe ? "开启" : "关闭" }, cloudData.map { $0.isDeluxe == localData.isDeluxe } ?? false))
        fields.append(diff("albumShape", "封面样式", localData.albumShape == "square" ? "正方形" : "默认卡片", cloudData.map { $0.albumShape == "square" ? "正方形" : "默认卡片" }, cloudData.map { $0.albumShape == localData.albumShape } ?? false))
        fields.append(diff("spaceLayout", "空间布局", localData.spaceLayout == "grid" ? "网格" : "浮动", cloudData.map { $0.spaceLayout == "grid" ? "网格" : "浮动" }, cloudData.map { $0.spaceLayout == localData.spaceLayout } ?? false))
        fields.append(diff("customFont", "自定义字体", localData.customFont.isEmpty ? "默认" : localData.customFont, cloudData.map { $0.customFont.isEmpty ? "默认" : $0.customFont }, cloudData.map { $0.customFont == localData.customFont } ?? false))
        fields.append(diff("gridSize", "默认网格", "\(localData.gridSize) 列", cloudData.map { "\($0.gridSize) 列" }, cloudData.map { $0.gridSize == localData.gridSize } ?? false))
        fields.append(diff("introEnabled", "启动开屏", localData.introEnabled ? "开启" : "关闭", cloudData.map { $0.introEnabled ? "开启" : "关闭" }, cloudData.map { $0.introEnabled == localData.introEnabled } ?? false))
        fields.append(diff("introDuration", "开屏时长", "\(localData.introDuration) 秒", cloudData.map { "\($0.introDuration) 秒" }, cloudData.map { $0.introDuration == localData.introDuration } ?? false))
        fields.append(diff("appreciateDuration", "欣赏时长", localData.appreciateDuration == 0 ? "不自动关闭" : "\(localData.appreciateDuration) 秒", cloudData.map { $0.appreciateDuration == 0 ? "不自动关闭" : "\($0.appreciateDuration) 秒" }, cloudData.map { $0.appreciateDuration == localData.appreciateDuration } ?? false))
        fields.append(diff("appreciateCount", "欣赏照片数", "\(localData.appreciateCount) 张", cloudData.map { "\($0.appreciateCount) 张" }, cloudData.map { $0.appreciateCount == localData.appreciateCount } ?? false))
        fields.append(diff("appreciateShowTitle", "欣赏大字", localData.appreciateShowTitle ? "显示" : "隐藏", cloudData.map { $0.appreciateShowTitle ? "显示" : "隐藏" }, cloudData.map { $0.appreciateShowTitle == localData.appreciateShowTitle } ?? false))
        fields.append(diff("backupIncludeWebdav", "备份含 WebDAV", localData.backupIncludeWebdav ? "包含" : "不包含", cloudData.map { $0.backupIncludeWebdav ? "包含" : "不包含" }, cloudData.map { $0.backupIncludeWebdav == localData.backupIncludeWebdav } ?? false))
        fields.append(diff(
            "webdav",
            "WebDAV 配置",
            {
                guard let webdav = localData.webdav else { return "未包含" }
                if webdav.url.isEmpty && webdav.user.isEmpty { return "未设置" }
                return "\(webdav.url.isEmpty ? "未填地址" : webdav.url)\(webdav.user.isEmpty ? "" : " · \(webdav.user)")"
            }(),
            cloudData.map { data in
                guard let webdav = data.webdav else { return "未包含" }
                if webdav.url.isEmpty && webdav.user.isEmpty { return "未设置" }
                return "\(webdav.url.isEmpty ? "未填地址" : webdav.url)\(webdav.user.isEmpty ? "" : " · \(webdav.user)")"
            },
            cloudData.map { $0.webdav == localData.webdav } ?? false
        ))
        return fields
    }
}
