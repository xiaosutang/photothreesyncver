import Foundation

enum StorageKeyName: String, CaseIterable, Sendable {
    case albums
    case folders
    case spaces
    case spaceLayout
    case profile
    case font
    case gridSize
    case leveling
    case themeName
    case mode
    case deluxe
    case albumShape
    case trash
    case webdavUrl
    case webdavUser
    case webdavFilename
    case webdavProxy
    case backupIncludeWebdav
    case webdavPassword
    case auth
    case syncMeta
    case deviceId
    case localBackup
    case introEnabled
    case introDuration
    case appreciateDuration
    case appreciateCount
    case appreciateShowTitle
    case identity
    case accountRegistry
    case accountSessions
}

enum StorageKeys {
    static let base: [StorageKeyName: String] = [
        .albums: "gallery-data",
        .folders: "gallery-folders",
        .spaces: "gallery-spaces",
        .spaceLayout: "gallery-space-layout",
        .profile: "gallery-profile",
        .font: "gallery-font",
        .gridSize: "gallery-grid-size",
        .leveling: "gallery-leveling",
        .themeName: "gallery-theme",
        .mode: "theme",
        .deluxe: "gallery-deluxe",
        .albumShape: "gallery-album-shape",
        .trash: "gallery-trash",
        .webdavUrl: "gallery-webdav-url",
        .webdavUser: "gallery-webdav-user",
        .webdavFilename: "gallery-webdav-filename",
        .webdavProxy: "gallery-webdav-proxy",
        .backupIncludeWebdav: "gallery-backup-include-webdav",
        .webdavPassword: "gallery-webdav-password",
        .auth: "gallery-auth",
        .syncMeta: "gallery-sync-meta",
        .deviceId: "gallery-device-id",
        .localBackup: "gallery-sync-last-local-backup",
        .introEnabled: "gallery-intro-enabled",
        .introDuration: "gallery-intro-duration",
        .appreciateDuration: "gallery-appreciate-duration",
        .appreciateCount: "gallery-appreciate-count",
        .appreciateShowTitle: "gallery-appreciate-show-title",
        .identity: "gallery-active-identity",
        .accountRegistry: "gallery-account-registry",
        .accountSessions: "gallery-account-sessions",
    ]

    static let globalKeyNames: Set<StorageKeyName> = [
        .webdavPassword,
        .auth,
        .deviceId,
        .localBackup,
        .identity,
        .accountRegistry,
        .accountSessions,
    ]

    static let nonSyncStorageKeys: [String] = [
        "gallery-webdav-password",
        "gallery-auth",
        "gallery-sync-meta",
        "gallery-device-id",
        "gallery-sync-last-local-backup",
        "gallery-active-identity",
        "gallery-account-registry",
        "gallery-account-sessions",
    ]

    static let backupVersion = 2
    static let defaultIntroEnabled = true
    static let defaultIntroDuration = 5
    static let introDurationMin = 1
    static let introDurationMax = 120
    static let defaultAppreciateDuration = 30
    static let appreciateDurationMin = 0
    static let appreciateDurationMax = 600
    static let defaultAppreciateCount = 48
    static let appreciateCountMin = 8
    static let appreciateCountMax = 120
    static let defaultAppreciateShowTitle = true
    static let defaultThemeName = "默认"
    static let defaultGridSize = 3
    static let gridSizes = [2, 3, 4, 5]

    static func sanitizeUserId(_ userId: String) -> String {
        let allowed = CharacterSet(charactersIn: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-")
        return String(userId.unicodeScalars.map { allowed.contains($0) ? Character($0) : "_" })
    }

    static func accountModeKey(safeUserId: String) -> String {
        "gallery-a-\(safeUserId)-theme"
    }

    static func accountThemeNameKey(safeUserId: String) -> String {
        "gallery-a-\(safeUserId)-theme-name"
    }

    static func toAccountKey(baseKey: String, safeUserId: String) -> String {
        if baseKey == base[.mode] { return accountModeKey(safeUserId: safeUserId) }
        if baseKey == base[.themeName] { return accountThemeNameKey(safeUserId: safeUserId) }
        if baseKey.hasPrefix("gallery-") {
            return "gallery-a-\(safeUserId)-\(baseKey.dropFirst("gallery-".count))"
        }
        return baseKey
    }

    static func key(for name: StorageKeyName, accountUserId: String?) -> String {
        guard let baseKey = base[name] else { return name.rawValue }
        if globalKeyNames.contains(name) { return baseKey }
        guard let accountUserId else { return baseKey }
        return toAccountKey(baseKey: baseKey, safeUserId: sanitizeUserId(accountUserId))
    }

    static func syncMetaKey(userId: String) -> String {
        key(for: .syncMeta, accountUserId: userId)
    }

    static func themeKeys(userId: String) -> (themeName: String, mode: String) {
        let safeUserId = sanitizeUserId(userId)
        return (accountThemeNameKey(safeUserId: safeUserId), accountModeKey(safeUserId: safeUserId))
    }

    static let syncableKeyNames: [StorageKeyName] = [
        .albums, .folders, .spaces, .spaceLayout, .profile, .font, .gridSize, .leveling,
        .themeName, .mode, .deluxe, .albumShape, .trash, .webdavUrl, .webdavUser,
        .webdavFilename, .webdavProxy, .backupIncludeWebdav, .introEnabled, .introDuration,
        .appreciateDuration, .appreciateCount, .appreciateShowTitle,
    ]

    static func isSyncableKey(_ keyName: String, accountUserId: String?) -> Bool {
        syncableKeyNames.contains { key(for: $0, accountUserId: accountUserId) == keyName }
    }
}

enum Defaults {
    static let spaces: [SpaceItem] = [
        SpaceItem(id: "space-favorites", name: "收藏", description: "值得反复看的瞬间", coverUrl: nil, accent: "#B86B4B", isSystem: true, createdAt: "2026-01-01T00:00:00.000Z"),
        SpaceItem(id: "space-cp", name: "CP", description: "喜欢的搭档与互动", coverUrl: nil, accent: "#B75D69", isSystem: true, createdAt: "2026-01-01T00:00:00.000Z"),
        SpaceItem(id: "space-leads", name: "男女主", description: "主角的高光与关系", coverUrl: nil, accent: "#6B7A8F", isSystem: true, createdAt: "2026-01-01T00:00:00.000Z"),
        SpaceItem(id: "space-scenes", name: "名场面", description: "一眼认出的经典画面", coverUrl: nil, accent: "#B08A3E", isSystem: true, createdAt: "2026-01-01T00:00:00.000Z"),
        SpaceItem(id: "space-plot", name: "剧情关键点", description: "推动故事的时刻", coverUrl: nil, accent: "#5F7A61", isSystem: true, createdAt: "2026-01-01T00:00:00.000Z"),
        SpaceItem(id: "space-other", name: "其他", description: "还没想好归类的", coverUrl: nil, accent: "#8A817C", isSystem: true, createdAt: "2026-01-01T00:00:00.000Z"),
    ]
}
