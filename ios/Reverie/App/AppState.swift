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
    let library: LibraryStore

    var identity: StoredIdentity
    var dataVersion = 0
    var selectedTab: AppTab = .albums

    init() {
        URLCache.shared = URLCache(memoryCapacity: 64 * 1024 * 1024, diskCapacity: 256 * 1024 * 1024)
        let store = LocalStore()
        let keychain = KeychainStore()
        let api = APIClient()
        let accountManager = AccountManager(store: store, keychain: keychain, authClient: AuthClient(api: api))
        let sync = SyncEngine(store: store, keychain: keychain, api: api, authClient: AuthClient(api: api))
        let identity = BackupCodec.resolveInitialIdentity(store: store, keychain: keychain)
        let library = LibraryStore(store: store, keychain: keychain, sync: sync)

        self.store = store
        self.keychain = keychain
        self.api = api
        self.accountManager = accountManager
        self.sync = sync
        self.identity = identity
        self.library = library

        self.sync.onDataApplied = { [weak self] in
            self?.library.reloadFromStore()
            self?.dataVersion += 1
        }
    }

    func start() {
        sync.start()
        Task { [weak self] in
            guard let self else { return }
            while !self.sync.initialCheckDone {
                try? await Task.sleep(for: .milliseconds(100))
                if Task.isCancelled { return }
            }
            guard self.identity.onboarded else { return }
            self.library.purgeExpiredTrash()
            self.library.performDailyLoginIfNeeded()
        }
    }

    private func refreshAfterIdentityChange() {
        identity = store.readIdentity()
        library.reloadFromStore()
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
            library.reloadFromStore()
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
            library.reloadFromStore()
        }
    }

    func logout() async {
        let needsReload = await accountManager.logoutCurrentAccount()
        if needsReload {
            refreshAfterIdentityChange()
        } else {
            identity = store.readIdentity()
            library.reloadFromStore()
        }
    }

    func forgetAccount(userId: String) async {
        await accountManager.forgetRememberedAccount(userId: userId)
        identity = store.readIdentity()
    }

    func reloadLocalData() {
        library.reloadFromStore()
        dataVersion += 1
        sync.noteLocalChange()
    }

    func reloadAfterLocalReset() {
        identity = BackupCodec.resolveInitialIdentity(store: store, keychain: keychain)
        library.reloadFromStore()
        sync.resetForIdentityChange()
        dataVersion += 1
    }

    func sceneBecameActive() {
        sync.handleForeground()
    }

    func sceneBecameInactive() {
        sync.pauseAutoCheck()
    }
}
