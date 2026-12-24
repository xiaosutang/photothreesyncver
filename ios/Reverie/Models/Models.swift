import Foundation

enum ThemeMode: String, Codable, Sendable {
    case light
    case dark
}

enum AlbumShape: String, Codable, Sendable {
    case standard
    case square
}

enum SpaceLayout: String, Codable, Sendable {
    case floating = "float"
    case grid
}

struct MediaItem: Codable, Identifiable, Equatable, Sendable {
    var id: String
    var url: String
    var title: String
    var description: String
    var dateAdded: String
    var mediaType: String?
    var tags: [String]?
    var spaceIds: [String]?
}

struct AlbumViewSettings: Codable, Equatable, Sendable {
    var mode: String
    var gridSize: Int
}

struct Album: Codable, Identifiable, Equatable, Sendable {
    var id: String
    var name: String
    var description: String
    var images: [MediaItem]
    var createdAt: String
    var coverUrl: String?
    var folderId: String?
    var viewSettings: AlbumViewSettings?
}

struct FolderItem: Codable, Identifiable, Equatable, Sendable {
    var id: String
    var name: String
    var description: String
    var coverUrl: String?
    var createdAt: String
}

struct SpaceItem: Codable, Identifiable, Equatable, Sendable {
    var id: String
    var name: String
    var description: String
    var coverUrl: String?
    var accent: String?
    var isSystem: Bool?
    var createdAt: String
}

struct TrashEntry: Codable, Identifiable, Equatable, Sendable {
    var id: String
    var type: String
    var deletedAt: String
    var album: Album?
    var image: MediaItem?
    var albumId: String?
    var albumName: String?
}

struct UserProfile: Codable, Equatable, Sendable {
    var name: String
    var signature: String
    var avatarUrl: String
    var id: String

    static let `default` = UserProfile(
        name: "游客",
        signature: "记录生活中的点点滴滴。",
        avatarUrl: "/placeholder.svg",
        id: "user-default"
    )
}

struct XpHistoryEntry: Codable, Equatable, Sendable {
    var timestamp: String
    var reason: String
    var amount: Int
}

struct LevelingData: Codable, Equatable, Sendable {
    var totalXp: Int
    var checkInHistory: [String]
    var lastLoginDate: String?
    var dailyXpGained: Int
    var xpHistory: [XpHistoryEntry]

    static let `default` = LevelingData(
        totalXp: 0,
        checkInHistory: [],
        lastLoginDate: nil,
        dailyXpGained: 0,
        xpHistory: []
    )
}

struct WebDAVConfig: Codable, Equatable, Sendable {
    var url: String
    var user: String
    var filename: String
    var proxy: String

    static let `default` = WebDAVConfig(
        url: "",
        user: "",
        filename: "gallery_backup.json",
        proxy: "/api/proxy"
    )
}

struct AppBackupData: Codable, Equatable, Sendable {
    var version: Int
    var exportedAt: String
    var albums: [Album]
    var folders: [FolderItem]
    var spaces: [SpaceItem]
    var profile: UserProfile
    var customFont: String
    var gridSize: Int
    var levelingData: LevelingData
    var themeName: String
    var mode: ThemeMode
    var isDeluxe: Bool
    var albumShape: AlbumShape
    var spaceLayout: SpaceLayout
    var introEnabled: Bool
    var introDuration: Int
    var appreciateDuration: Int
    var appreciateCount: Int
    var appreciateShowTitle: Bool
    var trash: [TrashEntry]
    var webdav: WebDAVConfig?
    var backupIncludeWebdav: Bool
}

struct AuthUser: Codable, Equatable, Sendable {
    var id: String
    var username: String
}

struct AuthState: Codable, Equatable, Sendable {
    var user: AuthUser
    var accessToken: String
    var refreshToken: String
}

struct SyncMeta: Codable, Equatable, Sendable {
    var userId: String
    var baseRevision: Int
    var dirty: Bool
    var lastSyncedAt: String?
}

struct CloudStatus: Codable, Equatable, Sendable {
    var revision: Int
    var updatedAt: String?
    var updatedByDevice: String?
    var hasData: Bool
    var levelingData: JSONValue?
}

struct CloudLibrary: Codable, Equatable, Sendable {
    var revision: Int
    var updatedAt: String?
    var updatedByDevice: String?
    var data: JSONValue?
}

struct CloudDevice: Codable, Identifiable, Equatable, Sendable {
    var deviceId: String
    var deviceName: String?
    var userAgent: String?
    var ip: String?
    var firstSeenAt: String?
    var lastLoginAt: String?
    var lastSeenAt: String?
    var loginCount: Int?

    var id: String { deviceId }
}

struct SyncConflict: Equatable, Sendable {
    var serverRevision: Int
    var serverUpdatedAt: String?
    var serverData: JSONValue?
    var localData: JSONValue
    var reason: String
}

struct PushResultInfo: Equatable, Sendable {
    var ok: Bool
    var message: String
    var at: String
    var fromRevision: Int?
    var toRevision: Int?
}

struct RememberedAccount: Codable, Identifiable, Equatable, Sendable {
    var userId: String
    var username: String
    var id: String { userId }
}

struct StoredIdentity: Codable, Equatable, Sendable {
    var kind: String
    var userId: String?
    var username: String?
    var onboarded: Bool

    static let guestUnonboarded = StoredIdentity(kind: "guest", userId: nil, username: nil, onboarded: false)
    static let guestOnboarded = StoredIdentity(kind: "guest", userId: nil, username: nil, onboarded: true)

    var isAccount: Bool { kind == "account" && userId != nil }

    init(kind: String, userId: String?, username: String?, onboarded: Bool) {
        self.kind = kind
        self.userId = userId
        self.username = username
        self.onboarded = onboarded
    }

    init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        kind = try container.decodeIfPresent(String.self, forKey: .kind) ?? "guest"
        userId = try container.decodeIfPresent(String.self, forKey: .userId)
        username = try container.decodeIfPresent(String.self, forKey: .username)
        onboarded = try container.decodeIfPresent(Bool.self, forKey: .onboarded) ?? true
    }
}
