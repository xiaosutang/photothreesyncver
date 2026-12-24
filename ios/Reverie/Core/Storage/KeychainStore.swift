import Foundation
import Security

private final class KeychainMemory: @unchecked Sendable {
    var values: [String: Data] = [:]
}

struct KeychainStore: Sendable {
    private let service: String
    private let memory: KeychainMemory?

    init(service: String = "com.reverie.app", inMemory: Bool = false) {
        self.service = service
        self.memory = inMemory ? KeychainMemory() : nil
    }

    func data(for key: String) -> Data? {
        if let memory {
            return memory.values[key]
        }
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: key,
            kSecReturnData as String: true,
            kSecMatchLimit as String: kSecMatchLimitOne,
        ]
        var result: AnyObject?
        let status = SecItemCopyMatching(query as CFDictionary, &result)
        guard status == errSecSuccess else { return nil }
        return result as? Data
    }

    func setData(_ data: Data?, for key: String) {
        if let memory {
            if let data {
                memory.values[key] = data
            } else {
                memory.values.removeValue(forKey: key)
            }
            return
        }
        let baseQuery: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: key,
        ]
        guard let data else {
            SecItemDelete(baseQuery as CFDictionary)
            return
        }
        let updateAttributes: [String: Any] = [
            kSecValueData as String: data,
        ]
        let status = SecItemUpdate(baseQuery as CFDictionary, updateAttributes as CFDictionary)
        if status == errSecItemNotFound {
            var insertQuery = baseQuery
            insertQuery[kSecValueData as String] = data
            insertQuery[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
            SecItemAdd(insertQuery as CFDictionary, nil)
        }
    }

    func loadAuth() -> AuthState? {
        guard let data = data(for: "gallery-auth"),
              let auth = try? JSONDecoder().decode(AuthState.self, from: data),
              !auth.accessToken.isEmpty,
              !auth.refreshToken.isEmpty,
              !auth.user.id.isEmpty else { return nil }
        return auth
    }

    func saveAuth(_ auth: AuthState?) {
        guard let auth else {
            setData(nil, for: "gallery-auth")
            return
        }
        setData(try? JSONEncoder().encode(auth), for: "gallery-auth")
    }

    func loadSessions() -> [String: AuthState] {
        guard let data = data(for: "gallery-account-sessions"),
              let sessions = try? JSONDecoder().decode([String: AuthState].self, from: data) else {
            return [:]
        }
        return sessions
    }

    func saveSessions(_ sessions: [String: AuthState]) {
        if sessions.isEmpty {
            setData(nil, for: "gallery-account-sessions")
        } else {
            setData(try? JSONEncoder().encode(sessions), for: "gallery-account-sessions")
        }
    }

    func saveSession(_ auth: AuthState) {
        var sessions = loadSessions()
        sessions[auth.user.id] = auth
        saveSessions(sessions)
    }

    func clearSession(userId: String) {
        var sessions = loadSessions()
        guard sessions[userId] != nil else { return }
        sessions.removeValue(forKey: userId)
        saveSessions(sessions)
    }

    func session(for userId: String) -> AuthState? {
        loadSessions()[userId]
    }

    func loadWebDAVPassword() -> String {
        guard let data = data(for: "gallery-webdav-password") else { return "" }
        return String(data: data, encoding: .utf8) ?? ""
    }

    func saveWebDAVPassword(_ password: String) {
        if password.isEmpty {
            setData(nil, for: "gallery-webdav-password")
        } else {
            setData(password.data(using: .utf8), for: "gallery-webdav-password")
        }
    }
}
