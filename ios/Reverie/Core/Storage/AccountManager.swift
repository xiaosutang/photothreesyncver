import Foundation

@MainActor
final class AccountManager {
    let store: LocalStore
    let keychain: KeychainStore
    private let authClient: AuthClient

    init(store: LocalStore, keychain: KeychainStore, authClient: AuthClient = AuthClient()) {
        self.store = store
        self.keychain = keychain
        self.authClient = authClient
    }

    func ensureAccountSyncMeta(userId: String) {
        let key = StorageKeys.syncMetaKey(userId: userId)
        if let raw = store.rawValue(forKey: key), let object = raw.objectValue {
            if object["userId"]?.stringValue == userId,
               let baseRevision = object["baseRevision"]?.intValue,
               let dirty = object["dirty"]?.boolValue {
                if baseRevision == 0 && !dirty && BackupCodec.hasLocalDataForAccount(userId: userId, store: store) {
                    let meta = SyncMeta(
                        userId: userId,
                        baseRevision: 0,
                        dirty: true,
                        lastSyncedAt: object["lastSyncedAt"]?.stringValue
                    )
                    CloudSupport.saveSyncMeta(meta, userId: userId, store: store)
                }
                return
            }
        }
        let hasLocalData = BackupCodec.hasLocalDataForAccount(userId: userId, store: store)
        let meta = SyncMeta(userId: userId, baseRevision: 0, dirty: hasLocalData, lastSyncedAt: nil)
        CloudSupport.saveSyncMeta(meta, userId: userId, store: store)
    }

    func readCurrentIdentity() -> StoredIdentity {
        store.readIdentity()
    }

    func getRememberedAccounts() -> [RememberedAccount] {
        BackupCodec.readRememberedAccounts(store: store)
    }

    private func deviceId() -> String {
        CloudSupport.getOrCreateDeviceId(store: store)
    }

    private func persistAuth(_ auth: AuthState?) {
        let previous = keychain.loadAuth()
        keychain.saveAuth(auth)
        if let auth {
            keychain.saveSession(auth)
        } else if let previous {
            keychain.clearSession(userId: previous.user.id)
        }
    }

    private func errorResult(_ error: Error, fallback: String) -> APIError {
        if let apiError = error as? APIError { return apiError }
        return APIError(message: "\(fallback)，请检查网络或服务地址", status: 0, code: nil)
    }

    func loginAndSwitch(username: String, password: String) async -> Result<AuthState, APIError> {
        do {
            let auth = try await authClient.login(
                username: username.trimmingCharacters(in: .whitespacesAndNewlines),
                password: password,
                deviceId: deviceId()
            )
            persistAuth(auth)
            BackupCodec.addRegistryEntry(store: store, userId: auth.user.id, username: auth.user.username)
            store.writeIdentity(StoredIdentity(kind: "account", userId: auth.user.id, username: auth.user.username, onboarded: true))
            ensureAccountSyncMeta(userId: auth.user.id)
            return .success(auth)
        } catch {
            return .failure(errorResult(error, fallback: "登录失败"))
        }
    }

    func registerAndSwitch(username: String, password: String) async -> Result<AuthState, APIError> {
        do {
            let auth = try await authClient.register(
                username: username.trimmingCharacters(in: .whitespacesAndNewlines),
                password: password,
                deviceId: deviceId()
            )
            persistAuth(auth)
            BackupCodec.addRegistryEntry(store: store, userId: auth.user.id, username: auth.user.username)
            store.writeIdentity(StoredIdentity(kind: "account", userId: auth.user.id, username: auth.user.username, onboarded: true))
            ensureAccountSyncMeta(userId: auth.user.id)
            AccountManager.markPostRegister()
            return .success(auth)
        } catch {
            return .failure(errorResult(error, fallback: "注册失败"))
        }
    }

    func switchToAccount(userId: String) -> Result<Void, APIError> {
        let current = store.readIdentity()
        if current.kind == "account" && current.userId == userId {
            return .success(())
        }
        guard let account = getRememberedAccounts().first(where: { $0.userId == userId }),
              let session = keychain.session(for: userId) else {
            return .failure(APIError(message: "需要重新登录该账号后才能切换", status: 0, code: nil))
        }
        keychain.saveAuth(session)
        store.writeIdentity(StoredIdentity(kind: "account", userId: account.userId, username: account.username, onboarded: true))
        ensureAccountSyncMeta(userId: account.userId)
        return .success(())
    }

    func enterGuestMode() -> Bool {
        let current = store.readIdentity()
        store.writeIdentity(.guestOnboarded)
        keychain.saveAuth(nil)
        return current.kind == "account"
    }

    func switchToGuest() -> Bool {
        enterGuestMode()
    }

    func logoutCurrentAccount() async -> Bool {
        let currentAuth = keychain.loadAuth()
        if let currentAuth {
            await authClient.logout(refreshToken: currentAuth.refreshToken)
            keychain.clearSession(userId: currentAuth.user.id)
        }
        keychain.saveAuth(nil)
        let current = store.readIdentity()
        store.writeIdentity(.guestOnboarded)
        return current.kind == "account"
    }

    func forgetRememberedAccount(userId: String) async {
        if let session = keychain.session(for: userId) {
            await authClient.logout(refreshToken: session.refreshToken)
        }
        let remaining = getRememberedAccounts().filter { $0.userId != userId }
        BackupCodec.writeRememberedAccounts(remaining, store: store)
        keychain.clearSession(userId: userId)
    }

    func updateAuthFromSync(_ next: AuthState?, previousUserId: String?) {
        keychain.saveAuth(next)
        if let next {
            keychain.saveSession(next)
        } else if let previousUserId {
            keychain.clearSession(userId: previousUserId)
        }
    }

    nonisolated static let postRegisterKey = "reverie-post-register-once"

    nonisolated static func markPostRegister() {
        UserDefaults.standard.set(true, forKey: postRegisterKey)
    }

    nonisolated static func consumePostRegister() -> Bool {
        let value = UserDefaults.standard.bool(forKey: postRegisterKey)
        if value { UserDefaults.standard.removeObject(forKey: postRegisterKey) }
        return value
    }
}
