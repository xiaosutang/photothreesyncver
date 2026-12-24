import Foundation
import Observation

enum AppTab: Hashable, Sendable {
    case albums
    case timeline
    case statistics
    case profile
}

@MainActor
@Observable
final class AppState {
    let store: LocalStore
    let keychain: KeychainStore
    let api: APIClient
    let accountManager: AccountManager
    let sync: SyncEngine

    var identity: StoredIdentity
    var dataVersion = 0
    var selectedTab: AppTab = .albums

    init() {
        let store = LocalStore()
        let keychain = KeychainStore()
        let api = APIClient()
        self.store = store
        self.keychain = keychain
        self.api = api
        self.accountManager = AccountManager(store: store, keychain: keychain, authClient: AuthClient(api: api))
        self.sync = SyncEngine(store: store, keychain: keychain, api: api, authClient: AuthClient(api: api))
        self.identity = BackupCodec.resolveInitialIdentity(store: store, keychain: keychain)
        self.sync.onDataApplied = { [weak self] in
            self?.dataVersion += 1
        }
    }

    func start() {
        sync.start()
    }

    private func refreshAfterIdentityChange() {
        identity = store.readIdentity()
        sync.resetForIdentityChange()
        dataVersion += 1
    }

    func login(username: String, password: String) async -> String? {
        switch await accountManager.loginAndSwitch(username: username, password: password) {
        case .success:
            refreshAfterIdentityChange()
            return nil
        case .failure(let error):
            return error.message
        }
    }

    func register(username: String, password: String) async -> String? {
        switch await accountManager.registerAndSwitch(username: username, password: password) {
        case .success:
            refreshAfterIdentityChange()
            return nil
        case .failure(let error):
            return error.message
        }
    }

    func enterGuestMode() {
        let needsReload = accountManager.enterGuestMode()
        if needsReload {
            refreshAfterIdentityChange()
        } else {
            identity = store.readIdentity()
        }
    }

    func switchToAccount(userId: String) -> String? {
        switch accountManager.switchToAccount(userId: userId) {
        case .success:
            refreshAfterIdentityChange()
            return nil
        case .failure(let error):
            return error.message
        }
    }

    func switchToGuest() {
        let needsReload = accountManager.switchToGuest()
        if needsReload {
            refreshAfterIdentityChange()
        } else {
            identity = store.readIdentity()
        }
    }

    func logout() async {
        let needsReload = await accountManager.logoutCurrentAccount()
        if needsReload {
            refreshAfterIdentityChange()
        } else {
            identity = store.readIdentity()
        }
    }

    func forgetAccount(userId: String) async {
        await accountManager.forgetRememberedAccount(userId: userId)
        identity = store.readIdentity()
    }

    func reloadLocalData() {
        dataVersion += 1
        sync.noteLocalChange()
    }

    func reloadAfterLocalReset() {
        identity = BackupCodec.resolveInitialIdentity(store: store, keychain: keychain)
        sync.resetForIdentityChange()
        dataVersion += 1
    }
}
