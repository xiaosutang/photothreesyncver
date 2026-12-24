import Foundation

@MainActor
final class LocalStore {
    private var storage: [String: JSONValue] = [:]
    private let fileURL: URL?

    init(fileURL: URL? = LocalStore.defaultFileURL()) {
        self.fileURL = fileURL
        load()
    }

    nonisolated static func defaultFileURL() -> URL {
        let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first
            ?? FileManager.default.temporaryDirectory
        return base.appendingPathComponent("Reverie", isDirectory: true).appendingPathComponent("storage.json")
    }

    private func load() {
        guard let fileURL, let data = try? Data(contentsOf: fileURL),
              let value = try? JSONValue.decode(from: data),
              let object = value.objectValue else { return }
        storage = object
    }

    private func save() {
        guard let fileURL else { return }
        do {
            try FileManager.default.createDirectory(at: fileURL.deletingLastPathComponent(), withIntermediateDirectories: true)
            let data = try JSONValue.object(storage).encodedData()
            try data.write(to: fileURL, options: .atomic)
        } catch {
            // Keep in-memory state when disk writes fail.
        }
    }

    func rawValue(forKey key: String) -> JSONValue? {
        storage[key]
    }

    func setRawValue(_ value: JSONValue?, forKey key: String) {
        if let value {
            storage[key] = value
        } else {
            storage.removeValue(forKey: key)
        }
        save()
    }

    func removeValue(forKey key: String) {
        setRawValue(nil, forKey: key)
    }

    func value(for name: StorageKeyName) -> JSONValue? {
        rawValue(forKey: key(for: name))
    }

    func setValue(_ value: JSONValue?, for name: StorageKeyName) {
        setRawValue(value, forKey: key(for: name))
    }

    func value(for name: StorageKeyName, accountUserId: String?) -> JSONValue? {
        rawValue(forKey: StorageKeys.key(for: name, accountUserId: accountUserId))
    }

    func setValue(_ value: JSONValue?, for name: StorageKeyName, accountUserId: String?) {
        setRawValue(value, forKey: StorageKeys.key(for: name, accountUserId: accountUserId))
    }

    func key(for name: StorageKeyName) -> String {
        StorageKeys.key(for: name, accountUserId: currentAccountUserId())
    }

    func currentAccountUserId() -> String? {
        let identity = readIdentity()
        return identity.kind == "account" ? identity.userId : nil
    }

    func readIdentity() -> StoredIdentity {
        guard let value = rawValue(forKey: StorageKeys.base[.identity]!),
              let decoded = try? decode(StoredIdentity.self, from: value) else {
            return .guestUnonboarded
        }
        if decoded.kind == "guest" || (decoded.kind == "account" && decoded.userId != nil) {
            return decoded
        }
        return .guestUnonboarded
    }

    func writeIdentity(_ identity: StoredIdentity) {
        setRawValue(try? encode(identity), forKey: StorageKeys.base[.identity]!)
    }

    func decode<T: Decodable>(_ type: T.Type, from value: JSONValue) throws -> T {
        let data = try value.encodedData()
        return try JSONDecoder().decode(type, from: data)
    }

    func decode<T: Decodable>(_ type: T.Type, for name: StorageKeyName) -> T? {
        guard let value = value(for: name) else { return nil }
        return try? decode(type, from: value)
    }

    func decode<T: Decodable>(_ type: T.Type, for name: StorageKeyName, fallback: T) -> T {
        decode(type, for: name) ?? fallback
    }

    func encode<T: Encodable>(_ value: T) throws -> JSONValue {
        let data = try JSONEncoder().encode(value)
        return try JSONValue.decode(from: data)
    }

    func setEncoded<T: Encodable>(_ value: T, for name: StorageKeyName) {
        if let encoded = try? encode(value) {
            setValue(encoded, for: name)
        }
    }

    func allKeys() -> [String] {
        Array(storage.keys)
    }

    func snapshotDictionary() -> [String: JSONValue] {
        storage
    }
}
