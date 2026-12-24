import Foundation

@MainActor
enum RecoveryService {
    private static let sensitiveKeys: Set<String> = [
        StorageKeys.base[.auth]!,
        StorageKeys.base[.accountSessions]!,
        StorageKeys.base[.webdavPassword]!,
    ]

    static func recoveryKeys(store: LocalStore) -> [String] {
        var keys = Set(StorageKeys.base.values)
        keys.insert("theme")
        for key in store.allKeys() where key.hasPrefix("gallery-") || key == "theme" {
            keys.insert(key)
        }
        return keys.filter { !sensitiveKeys.contains($0) }.sorted()
    }

    static func exportData(store: LocalStore) -> JSONValue {
        var object: [String: JSONValue] = [:]
        for key in recoveryKeys(store: store) {
            if let value = store.rawValue(forKey: key) {
                object[key] = value
            }
        }
        return .object(object)
    }

    @discardableResult
    static func clearLocalData(store: LocalStore) -> Int {
        var removed = 0
        for key in recoveryKeys(store: store) where store.rawValue(forKey: key) != nil {
            store.removeValue(forKey: key)
            removed += 1
        }
        return removed
    }

    static func localDateKey(_ date: Date = Date()) -> String {
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.dateFormat = "yyyy-MM-dd"
        return formatter.string(from: date)
    }
}
