import Foundation

@MainActor
enum CloudSupport {
    static func isoNow() -> String {
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return formatter.string(from: Date())
    }

    static func getOrCreateDeviceId(store: LocalStore) -> String {
        let key = StorageKeys.base[.deviceId]!
        if let existing = store.rawValue(forKey: key) {
            if let string = existing.stringValue, !string.isEmpty { return string }
        }
        let id = UUID().uuidString.lowercased()
        store.setRawValue(.string(id), forKey: key)
        return id
    }

    static func parseSyncMeta(_ value: JSONValue?) -> SyncMeta? {
        guard let object = value?.objectValue, let userId = object["userId"]?.stringValue else { return nil }
        let baseRevision = object["baseRevision"]?.intValue ?? 0
        return SyncMeta(
            userId: userId,
            baseRevision: max(0, baseRevision),
            dirty: object["dirty"]?.boolValue == true,
            lastSyncedAt: object["lastSyncedAt"]?.stringValue
        )
    }

    static func loadSyncMeta(store: LocalStore) -> SyncMeta? {
        parseSyncMeta(store.value(for: .syncMeta))
    }

    static func saveSyncMeta(_ meta: SyncMeta?, store: LocalStore) {
        if let meta, let encoded = try? store.encode(meta) {
            store.setValue(encoded, for: .syncMeta)
        } else {
            store.setValue(nil, for: .syncMeta)
        }
    }

    static func loadSyncMeta(userId: String, store: LocalStore) -> SyncMeta? {
        parseSyncMeta(store.rawValue(forKey: StorageKeys.syncMetaKey(userId: userId)))
    }

    static func saveSyncMeta(_ meta: SyncMeta?, userId: String, store: LocalStore) {
        let key = StorageKeys.syncMetaKey(userId: userId)
        if let meta, let encoded = try? store.encode(meta) {
            store.setRawValue(encoded, forKey: key)
        } else {
            store.removeValue(forKey: key)
        }
    }

    static func resolveSyncBaseline(meta: SyncMeta?, userId: String, hasLocalData: Bool) -> (sameUser: Bool, baseRevision: Int, dirty: Bool) {
        let sameUser = meta?.userId == userId
        return (
            sameUser: sameUser,
            baseRevision: sameUser ? (meta?.baseRevision ?? 0) : 0,
            dirty: sameUser ? (meta?.dirty ?? false) : hasLocalData
        )
    }

    static func buildPostPushSyncMeta(userId: String, revision: Int, pushedVersion: Int, currentVersion: Int, syncedAt: String) -> SyncMeta {
        SyncMeta(
            userId: userId,
            baseRevision: revision,
            dirty: currentVersion != pushedVersion,
            lastSyncedAt: syncedAt
        )
    }

    static func hasPendingLocalChange(dirty: Bool, checkVersion: Int, currentVersion: Int) -> Bool {
        dirty || currentVersion != checkVersion
    }

    static func formatSyncTime(_ iso: String?) -> String {
        guard let iso, !iso.isEmpty else { return "从未" }
        let isoFormatter = ISO8601DateFormatter()
        isoFormatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        var date = isoFormatter.date(from: iso)
        if date == nil {
            isoFormatter.formatOptions = [.withInternetDateTime]
            date = isoFormatter.date(from: iso)
        }
        guard let date else { return "未知" }
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "zh_CN")
        formatter.dateStyle = .medium
        formatter.timeStyle = .short
        return formatter.string(from: date)
    }
}
