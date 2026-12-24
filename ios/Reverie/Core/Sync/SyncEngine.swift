import Foundation
import Observation

@MainActor
@Observable
final class SyncEngine {
    let store: LocalStore
    let keychain: KeychainStore
    let api: APIClient
    let authClient: AuthClient
    let deviceId: String

    var auth: AuthState?
    var meta: SyncMeta?
    var status: CloudStatus?
    var isSyncing = false
    var initialCheckDone = false
    var lastCheckedAt: String?
    var lastError = ""
    var notice = ""
    var conflict: SyncConflict?
    var lastPushResult: PushResultInfo?
    var onDataApplied: (() -> Void)?

    @ObservationIgnored private var busy = false
    @ObservationIgnored private var applying = false
    @ObservationIgnored private var localChangeVersion = 0
    @ObservationIgnored private var pushTask: Task<Void, Never>?
    @ObservationIgnored private var refreshTask: Task<AuthState?, Never>?
    @ObservationIgnored private var autoCheckTask: Task<Void, Never>?
    @ObservationIgnored private var initialCheckStarted = false
    @ObservationIgnored private var pendingPush = false

    init(
        store: LocalStore,
        keychain: KeychainStore,
        api: APIClient = APIClient(),
        authClient: AuthClient? = nil
    ) {
        self.store = store
        self.keychain = keychain
        self.api = api
        self.authClient = authClient ?? AuthClient(api: api)
        self.deviceId = CloudSupport.getOrCreateDeviceId(store: store)
        self.auth = keychain.loadAuth()
        self.meta = CloudSupport.loadSyncMeta(store: store)
    }

    func loadFromStorage() {
        pushTask?.cancel()
        pushTask = nil
        refreshTask?.cancel()
        refreshTask = nil
        autoCheckTask?.cancel()
        autoCheckTask = nil
        busy = false
        applying = false
        isSyncing = false
        localChangeVersion = 0
        initialCheckStarted = false
        initialCheckDone = false
        pendingPush = false
        auth = keychain.loadAuth()
        meta = CloudSupport.loadSyncMeta(store: store)
        status = nil
        lastCheckedAt = nil
        lastError = ""
        notice = ""
        conflict = nil
        lastPushResult = nil
    }

    func resetForIdentityChange() {
        loadFromStorage()
        start()
    }

    func start() {
        guard !initialCheckStarted else { return }
        initialCheckStarted = true
        Task { [weak self] in
            guard let self else { return }
            if self.auth == nil {
                self.initialCheckDone = true
                return
            }
            await self.checkCloud(silent: true, applyRemote: true)
            self.initialCheckDone = true
            if self.pendingPush {
                self.pendingPush = false
                if self.auth != nil && self.conflict == nil && self.meta?.dirty == true {
                    self.schedulePush()
                }
            }
        }
        startAutoCheckTimer()
    }

    private func startAutoCheckTimer() {
        autoCheckTask?.cancel()
        autoCheckTask = Task { [weak self] in
            while !Task.isCancelled {
                try? await Task.sleep(for: .seconds(600))
                guard let self, !Task.isCancelled else { return }
                if self.auth == nil || self.busy || self.conflict != nil { continue }
                await self.checkCloud(silent: true, applyRemote: false)
            }
        }
    }

    func handleForeground() {
        if !initialCheckStarted {
            start()
            return
        }
        resumeAutoCheck()
        guard auth != nil, conflict == nil, !busy else { return }
        Task { [weak self] in
            await self?.checkCloud(silent: true, applyRemote: false)
        }
    }

    func pauseAutoCheck() {
        autoCheckTask?.cancel()
        autoCheckTask = nil
    }

    func resumeAutoCheck() {
        guard initialCheckStarted, autoCheckTask == nil else { return }
        startAutoCheckTimer()
    }

    private func updateAuth(_ next: AuthState?) {
        let previous = auth
        keychain.saveAuth(next)
        if let next {
            keychain.saveSession(next)
        } else if let previous {
            keychain.clearSession(userId: previous.user.id)
        }
        auth = next
    }

    private func updateMeta(_ next: SyncMeta?) {
        meta = next
        CloudSupport.saveSyncMeta(next, store: store)
    }

    private func commitPushRevision(userId: String, revision: Int, pushedVersion: Int) -> Bool {
        guard auth?.user.id == userId else { return false }
        let next = CloudSupport.buildPostPushSyncMeta(
            userId: userId,
            revision: revision,
            pushedVersion: pushedVersion,
            currentVersion: localChangeVersion,
            syncedAt: CloudSupport.isoNow()
        )
        updateMeta(next)
        return next.dirty
    }

    private func applyMergedLeveling(cloudLeveling: JSONValue?) -> LevelingData {
        let local = BackupCodec.readLocalLeveling(store: store)
        let cloud = cloudLeveling.map { Normalization.normalizeLeveling($0) }
        let merged = Leveling.merge(local, cloud)
        if merged != local {
            applying = true
            defer { applying = false }
            BackupCodec.writeLocalLeveling(merged, store: store)
        }
        return merged
    }

    private func errorMessage(_ error: Error, fallback: String) -> String {
        if let apiError = error as? APIError, !apiError.message.isEmpty { return apiError.message }
        if let localized = error as? LocalizedError, let description = localized.errorDescription, !description.isEmpty {
            return description
        }
        return fallback
    }

    private func refreshAuth() async -> AuthState? {
        if let refreshTask {
            return await refreshTask.value
        }
        let task = Task<AuthState?, Never> { [weak self] in
            guard let self else { return nil }
            let memoryAuth = self.auth
            guard let memoryAuth, !memoryAuth.refreshToken.isEmpty else { return nil }

            let storedBefore = self.keychain.loadAuth()
            if let storedBefore, storedBefore.user.id == memoryAuth.user.id, storedBefore.refreshToken != memoryAuth.refreshToken {
                self.updateAuth(storedBefore)
                return storedBefore
            }
            let current = (storedBefore?.user.id == memoryAuth.user.id ? storedBefore : memoryAuth) ?? memoryAuth
            let sentRefreshToken = current.refreshToken

            do {
                let next = try await self.authClient.refresh(
                    refreshToken: sentRefreshToken,
                    deviceId: self.deviceId,
                    deviceName: APIConfig.deviceName
                )
                if let latest = self.keychain.loadAuth(), latest.user.id != next.user.id {
                    return nil
                }
                self.updateAuth(next)
                return next
            } catch let error as APIError where error.status == 401 || error.status == 403 {
                try? await Task.sleep(for: .milliseconds(250))
                let latest = self.keychain.loadAuth()
                if let latest, latest.user.id == current.user.id, latest.refreshToken != sentRefreshToken {
                    self.updateAuth(latest)
                    return latest
                }
                if let latest, latest.user.id != current.user.id {
                    return nil
                }
                self.updateAuth(nil)
                self.updateMeta(nil)
                return nil
            } catch {
                return nil
            }
        }
        refreshTask = task
        let result = await task.value
        refreshTask = nil
        return result
    }

    private func authedRequest(path: String, method: String = "GET", body: JSONValue? = nil) async throws -> (Data, HTTPURLResponse) {
        guard let current = auth else {
            throw APIError(message: "请先登录", status: 401, code: "UNAUTHORIZED")
        }
        var (data, response) = try await api.request(path: path, method: method, body: body, accessToken: current.accessToken)
        if response.statusCode == 401 {
            guard let refreshed = await refreshAuth() else {
                throw APIError(message: "登录已过期，请重新登录", status: 401, code: "UNAUTHORIZED")
            }
            if refreshed.user.id != current.user.id {
                throw APIError(message: "账号已切换，请刷新页面后重试", status: 401, code: "ACCOUNT_CHANGED")
            }
            (data, response) = try await api.request(path: path, method: method, body: body, accessToken: refreshed.accessToken)
        }
        return (data, response)
    }

    private func withBusy<T>(_ task: () async -> T) async -> T? {
        if busy { return nil }
        busy = true
        isSyncing = true
        defer {
            busy = false
            isSyncing = false
        }
        return await task()
    }

    private struct PutResponse: Decodable {
        let revision: Int
        let updatedAt: String?
    }

    private struct ConflictResponse: Decodable {
        let serverRevision: Int?
        let serverUpdatedAt: String?
        let serverData: JSONValue?
    }

    private struct DevicesResponse: Decodable {
        let devices: [CloudDevice]
    }

    private func putRequest(baseRevision: Int, snapshot: JSONValue) async throws -> (Data, HTTPURLResponse) {
        let body = JSONValue.object([
            "baseRevision": .number(Double(baseRevision)),
            "data": snapshot,
            "deviceId": .string(deviceId),
        ])
        return try await authedRequest(path: "/api/sync", method: "PUT", body: body)
    }

    private func doPushSnapshot(_ snapshot: JSONValue, baseRevision: Int, allowLevelMergeRetry: Bool = true) async throws -> String {
        guard let current = auth else { return "error" }
        let pushedVersion = localChangeVersion
        let (data, response) = try await putRequest(baseRevision: baseRevision, snapshot: snapshot)
        if auth?.user.id != current.user.id { return "error" }

        if response.statusCode == 409 {
            let body = (try? JSONDecoder().decode(ConflictResponse.self, from: data))
            let serverRevision = body?.serverRevision ?? 0
            let serverUpdatedAt = body?.serverUpdatedAt
            let serverData = body?.serverData

            if let serverData, BackupCodec.snapshotsEqual(snapshot, serverData) {
                let hasNewerChanges = commitPushRevision(userId: current.user.id, revision: serverRevision, pushedVersion: pushedVersion)
                status = CloudStatus(revision: serverRevision, updatedAt: serverUpdatedAt, updatedByDevice: nil, hasData: serverRevision > 0, levelingData: nil)
                lastError = ""
                lastPushResult = PushResultInfo(
                    ok: true,
                    message: hasNewerChanges
                        ? "已对齐云端版本 r\(serverRevision)，正在继续上传本机新修改"
                        : "本地与云端数据一致，已静默同步到云端版本 r\(serverRevision)",
                    at: CloudSupport.isoNow(),
                    fromRevision: baseRevision,
                    toRevision: serverRevision
                )
                if hasNewerChanges { schedulePush() }
                return "ok"
            }

            if allowLevelMergeRetry, let serverData, BackupCodec.snapshotsEqualExceptLeveling(snapshot, serverData) {
                let mergedLeveling = applyMergedLeveling(cloudLeveling: serverData["levelingData"])
                let mergedSnapshot = snapshot.setting("levelingData", to: Normalization.encode(mergedLeveling))
                if BackupCodec.snapshotsEqual(mergedSnapshot, serverData) {
                    let hasNewerChanges = commitPushRevision(userId: current.user.id, revision: serverRevision, pushedVersion: pushedVersion)
                    status = CloudStatus(revision: serverRevision, updatedAt: serverUpdatedAt, updatedByDevice: nil, hasData: serverRevision > 0, levelingData: nil)
                    lastError = ""
                    lastPushResult = PushResultInfo(
                        ok: true,
                        message: hasNewerChanges
                            ? "已自动合并等级到云端版本 r\(serverRevision)，正在继续上传本机新修改"
                            : "已自动合并等级到云端版本 r\(serverRevision)",
                        at: CloudSupport.isoNow(),
                        fromRevision: baseRevision,
                        toRevision: serverRevision
                    )
                    if hasNewerChanges { schedulePush() }
                    return "ok"
                }
                let retried = try await doPushSnapshot(mergedSnapshot, baseRevision: serverRevision, allowLevelMergeRetry: false)
                if retried == "ok" {
                    let toRevision = meta?.baseRevision ?? serverRevision + 1
                    lastPushResult = PushResultInfo(
                        ok: true,
                        message: "已自动合并等级并上传到云端版本 r\(toRevision)",
                        at: CloudSupport.isoNow(),
                        fromRevision: baseRevision,
                        toRevision: toRevision
                    )
                }
                return retried
            }

            conflict = SyncConflict(
                serverRevision: serverRevision,
                serverUpdatedAt: serverUpdatedAt,
                serverData: serverData,
                localData: snapshot,
                reason: "push"
            )
            lastPushResult = PushResultInfo(
                ok: false,
                message: "云端已有新版本 r\(serverRevision)，需要选择保留云端还是本机",
                at: CloudSupport.isoNow(),
                fromRevision: baseRevision,
                toRevision: serverRevision
            )
            return "conflict"
        }

        guard (200..<300).contains(response.statusCode) else {
            let error = APIClient.readError(data: data, status: response.statusCode, fallback: "上传云端数据失败")
            lastError = error.message
            lastPushResult = PushResultInfo(
                ok: false,
                message: error.message,
                at: CloudSupport.isoNow(),
                fromRevision: baseRevision,
                toRevision: nil
            )
            return "error"
        }

        let decoded = try APIClient.decode(PutResponse.self, from: data, fallback: "上传云端数据失败", status: response.statusCode)
        let revision = decoded.revision
        let hasNewerChanges = commitPushRevision(userId: current.user.id, revision: revision, pushedVersion: pushedVersion)
        status = CloudStatus(revision: revision, updatedAt: decoded.updatedAt, updatedByDevice: deviceId, hasData: revision > 0, levelingData: nil)
        lastError = ""
        lastPushResult = PushResultInfo(
            ok: true,
            message: hasNewerChanges
                ? "上传成功，云端版本 r\(baseRevision) → r\(revision)，正在继续上传本机新修改"
                : "上传成功，云端版本 r\(baseRevision) → r\(revision)",
            at: CloudSupport.isoNow(),
            fromRevision: baseRevision,
            toRevision: revision
        )
        if hasNewerChanges { schedulePush() }
        return "ok"
    }

    private func doPush(snapshot: JSONValue? = nil, baseRevisionOverride: Int? = nil) async throws -> String {
        guard let current = auth else { return "error" }
        let localMeta = meta
        let baseRevision = baseRevisionOverride ?? (localMeta?.userId == current.user.id ? (localMeta?.baseRevision ?? 0) : 0)
        let payload = snapshot ?? BackupCodec.buildCurrentSnapshot(store: store, includeWebdav: true)
        return try await doPushSnapshot(payload, baseRevision: baseRevision)
    }

    @discardableResult
    func pushNow() async -> Bool {
        guard auth != nil else {
            lastError = "请先登录"
            lastPushResult = PushResultInfo(ok: false, message: "请先登录", at: CloudSupport.isoNow(), fromRevision: nil, toRevision: nil)
            return false
        }
        if busy {
            let message = "正在同步中，请稍候后重试"
            notice = message
            lastPushResult = PushResultInfo(ok: false, message: message, at: CloudSupport.isoNow(), fromRevision: nil, toRevision: nil)
            return false
        }
        let result = await withBusy { () async -> String in
            do {
                return try await self.doPush()
            } catch {
                let message = self.errorMessage(error, fallback: "同步失败")
                self.lastError = message
                self.lastPushResult = PushResultInfo(ok: false, message: message, at: CloudSupport.isoNow(), fromRevision: nil, toRevision: nil)
                return "error"
            }
        }
        if result == "ok" {
            let revision = meta?.baseRevision
            if meta?.dirty == true {
                notice = revision.map { "已同步到 r\($0)，正在继续上传本机新修改" } ?? "正在继续上传本机新修改"
            } else {
                notice = revision.map { "同步成功，云端版本 r\($0)" } ?? "同步成功"
            }
            return true
        }
        if result == nil {
            let message = "正在同步中，请稍候后重试"
            notice = message
            lastPushResult = PushResultInfo(ok: false, message: message, at: CloudSupport.isoNow(), fromRevision: nil, toRevision: nil)
        }
        return false
    }

    private func fetchLibrary() async throws -> CloudLibrary {
        let (data, response) = try await authedRequest(path: "/api/sync")
        guard (200..<300).contains(response.statusCode) else {
            throw APIClient.readError(data: data, status: response.statusCode, fallback: "读取云端数据失败")
        }
        return try APIClient.decode(CloudLibrary.self, from: data, fallback: "读取云端数据失败", status: response.statusCode)
    }

    private func fetchStatus() async throws -> CloudStatus {
        let (data, response) = try await authedRequest(path: "/api/sync/status")
        guard (200..<300).contains(response.statusCode) else {
            throw APIClient.readError(data: data, status: response.statusCode, fallback: "检查云端状态失败")
        }
        return try APIClient.decode(CloudStatus.self, from: data, fallback: "检查云端状态失败", status: response.statusCode)
    }

    func listDevices() async throws -> [CloudDevice] {
        let (data, response) = try await authedRequest(path: "/api/auth/devices")
        guard (200..<300).contains(response.statusCode) else {
            throw APIClient.readError(data: data, status: response.statusCode, fallback: "读取登录设备失败")
        }
        return try APIClient.decode(DevicesResponse.self, from: data, fallback: "读取登录设备失败", status: response.statusCode).devices
    }

    func compareCloud() async throws -> CloudCompareResult {
        guard auth != nil else {
            throw APIError(message: "请先登录", status: 401, code: "UNAUTHORIZED")
        }
        let lib = try await fetchLibrary()
        let localSnapshot = BackupCodec.buildCurrentSnapshot(store: store, includeWebdav: true)
        guard let localSummary = SyncDiagnostics.summarize(localSnapshot) else {
            throw APIError(message: "本机数据解析失败，无法生成诊断信息", status: 0, code: nil)
        }
        return CloudCompareResult(
            revision: lib.revision,
            updatedAt: lib.updatedAt,
            updatedByDevice: lib.updatedByDevice,
            hasData: lib.data != nil,
            at: CloudSupport.isoNow(),
            localSummary: localSummary,
            cloudSummary: summarize(lib.data),
            fields: SyncDiagnostics.compare(local: localSnapshot, cloud: lib.data)
        )
    }

    private func summarize(_ snapshot: JSONValue?) -> SnapshotSummary? {
        guard let snapshot else { return nil }
        return SyncDiagnostics.summarize(snapshot)
    }

    private func mergedSnapshot(_ localSnapshot: JSONValue, withCloudData cloudData: JSONValue?) -> JSONValue {
        let localLeveling = Normalization.normalizeLeveling(localSnapshot["levelingData"])
        let cloudLeveling = cloudData?["levelingData"].map { Normalization.normalizeLeveling($0) }
        let merged = Leveling.merge(localLeveling, cloudLeveling)
        return localSnapshot.setting("levelingData", to: Normalization.encode(merged))
    }

    private func applyCloudData(serverRevision: Int, data: JSONValue) async throws {
        guard let current = auth else {
            throw APIError(message: "请先登录", status: 401, code: "UNAUTHORIZED")
        }
        let parsed: ParsedBackup
        switch BackupCodec.parsePayload(data) {
        case .success(let value):
            parsed = value
        case .failure(let error):
            throw APIError(message: "云端数据格式异常：\(error.localizedDescription)", status: 0, code: nil)
        }
        BackupCodec.saveLocalBackup(store: store)
        applying = true
        defer { applying = false }
        BackupCodec.applySnapshot(parsed.data, store: store)
        updateMeta(SyncMeta(userId: current.user.id, baseRevision: serverRevision, dirty: false, lastSyncedAt: CloudSupport.isoNow()))
        onDataApplied?()
    }

    func checkCloud(silent: Bool = false, applyRemote: Bool? = nil) async {
        let allowRemoteApply = applyRemote ?? !silent
        guard auth != nil else {
            if !silent { lastError = "请先登录" }
            return
        }
        await withBusy {
            await self.performCheckCloud(silent: silent, allowRemoteApply: allowRemoteApply)
        }
    }

    private func performCheckCloud(silent: Bool, allowRemoteApply: Bool) async {
        let checkVersion = localChangeVersion
        if !silent {
            lastError = ""
            notice = ""
        }
        do {
            let st = try await fetchStatus()
            status = st
            lastCheckedAt = CloudSupport.isoNow()

            guard let current = auth else { return }
            let baseline = CloudSupport.resolveSyncBaseline(
                meta: meta,
                userId: current.user.id,
                hasLocalData: BackupCodec.hasLocalLibraryData(store: store)
            )
            let baseRevision = baseline.baseRevision
            let dirty = CloudSupport.hasPendingLocalChange(
                dirty: baseline.dirty,
                checkVersion: checkVersion,
                currentVersion: localChangeVersion
            )

            let cloudLeveling = st.levelingData
            let localLevelingBefore = BackupCodec.readLocalLeveling(store: store)
            let mergedLeveling = applyMergedLeveling(cloudLeveling: cloudLeveling)
            let localLevelingChanged = mergedLeveling != Leveling.merge(localLevelingBefore, nil)
            let localHasMoreLeveling: Bool = {
                guard let cloudLeveling else { return false }
                return mergedLeveling != Leveling.merge(Normalization.normalizeLeveling(cloudLeveling), nil)
            }()

            if st.revision > baseRevision {
                let lib = try await fetchLibrary()
                guard let latestCurrent = auth else { return }
                let latestBaseline = CloudSupport.resolveSyncBaseline(
                    meta: meta,
                    userId: latestCurrent.user.id,
                    hasLocalData: BackupCodec.hasLocalLibraryData(store: store)
                )
                let latestDirty = CloudSupport.hasPendingLocalChange(
                    dirty: latestBaseline.dirty,
                    checkVersion: checkVersion,
                    currentVersion: localChangeVersion
                )
                let latestBaseRevision = latestBaseline.baseRevision

                if st.revision <= latestBaseRevision {
                    if latestDirty {
                        let result = try await doPush()
                        if result == "ok" && !silent { notice = "本机修改已上传，云端已是最新" }
                    }
                    return
                }

                if latestDirty {
                    let localSnapshot = BackupCodec.buildCurrentSnapshot(store: store, includeWebdav: true)
                    let mergedLocalSnapshot = mergedSnapshot(localSnapshot, withCloudData: lib.data)
                    if let libData = lib.data, BackupCodec.snapshotsEqual(mergedLocalSnapshot, libData) {
                        updateMeta(SyncMeta(userId: latestCurrent.user.id, baseRevision: lib.revision, dirty: false, lastSyncedAt: CloudSupport.isoNow()))
                        if !silent { notice = "本地与云端数据一致，已同步版本信息" }
                        return
                    }
                    if let libData = lib.data, BackupCodec.snapshotsEqualExceptLeveling(mergedLocalSnapshot, libData) {
                        let result = try await doPushSnapshot(mergedLocalSnapshot, baseRevision: lib.revision)
                        if result == "ok" && !silent {
                            let revision = meta?.baseRevision ?? lib.revision + 1
                            notice = "已自动合并等级并同步到云端版本 r\(revision)"
                        }
                        return
                    }
                    conflict = SyncConflict(
                        serverRevision: lib.revision,
                        serverUpdatedAt: lib.updatedAt,
                        serverData: lib.data,
                        localData: mergedLocalSnapshot,
                        reason: "check"
                    )
                    if !silent { notice = "云端有新版本，本机也有未同步修改，请选择保留哪一份" }
                    return
                }

                if let libData = lib.data {
                    if !allowRemoteApply {
                        if !silent { notice = "检测到云端有新版本，请手动点击“检查云端更新”应用" }
                        return
                    }
                    let mergedLevelingForCloud = Leveling.merge(
                        Normalization.normalizeLeveling(libData["levelingData"]),
                        localLevelingBefore
                    )
                    let mergedCloudData = libData.setting("levelingData", to: Normalization.encode(mergedLevelingForCloud))
                    try await applyCloudData(serverRevision: lib.revision, data: mergedCloudData)
                    return
                }
                if !silent { notice = "云端已是最新（版本 r\(st.revision)）" }
                return
            }

            if st.revision == baseRevision {
                if dirty {
                    let result = try await doPush()
                    if result == "ok" && !silent { notice = "本机修改已上传，云端已是最新" }
                    return
                }
                if localHasMoreLeveling {
                    let localSnapshot = BackupCodec.buildCurrentSnapshot(store: store, includeWebdav: true)
                    let mergedSnapshotValue = mergedSnapshot(localSnapshot, withCloudData: .object(["levelingData": cloudLeveling ?? .null]))
                    let result = try await doPushSnapshot(mergedSnapshotValue, baseRevision: st.revision)
                    if result == "ok" && !silent {
                        let revision = meta?.baseRevision ?? st.revision + 1
                        notice = "已把更高等级同步到云端（版本 r\(revision)）"
                    }
                    return
                }
                if localLevelingChanged && cloudLeveling != nil {
                    updateMeta(SyncMeta(userId: current.user.id, baseRevision: st.revision, dirty: false, lastSyncedAt: CloudSupport.isoNow()))
                    if !silent {
                        let level = Leveling.calculateLevel(mergedLeveling.totalXp).level
                        notice = "已合并云端更高等级（Lv.\(level) · \(mergedLeveling.totalXp) XP）"
                    }
                    return
                }
                if !silent { notice = "云端已是最新（版本 r\(st.revision)）" }
                return
            }

            let lib = try await fetchLibrary()
            guard let latestCurrent = auth else { return }
            let localSnapshot = BackupCodec.buildCurrentSnapshot(store: store, includeWebdav: true)
            let mergedLocalSnapshot = mergedSnapshot(localSnapshot, withCloudData: lib.data)
            let hasLocalData = BackupCodec.hasLocalLibraryData(store: store)
            if !hasLocalData, let libData = lib.data {
                if !allowRemoteApply {
                    if !silent { notice = "检测到云端版本已回退，请手动点击“检查云端更新”应用" }
                    return
                }
                let mergedLevelingForCloud = Leveling.merge(
                    Normalization.normalizeLeveling(libData["levelingData"]),
                    localLevelingBefore
                )
                let mergedCloudData = libData.setting("levelingData", to: Normalization.encode(mergedLevelingForCloud))
                try await applyCloudData(serverRevision: lib.revision, data: mergedCloudData)
                return
            }
            if lib.data == nil && !hasLocalData {
                updateMeta(SyncMeta(userId: latestCurrent.user.id, baseRevision: lib.revision, dirty: false, lastSyncedAt: CloudSupport.isoNow()))
                if !silent { notice = "已重置云端版本基线（r\(lib.revision)）" }
                return
            }
            if let libData = lib.data, BackupCodec.snapshotsEqual(mergedLocalSnapshot, libData) {
                updateMeta(SyncMeta(userId: latestCurrent.user.id, baseRevision: lib.revision, dirty: false, lastSyncedAt: CloudSupport.isoNow()))
                if !silent { notice = "已重置云端版本基线（r\(lib.revision)）" }
                return
            }
            conflict = SyncConflict(
                serverRevision: lib.revision,
                serverUpdatedAt: lib.updatedAt,
                serverData: lib.data,
                localData: mergedLocalSnapshot,
                reason: "check"
            )
            if !silent { notice = "云端版本已回退，请选择保留云端还是本机" }
        } catch {
            if !silent {
                lastError = errorMessage(error, fallback: "检查云端更新失败")
            }
        }
    }

    @discardableResult
    func importBackupAndPush(raw: JSONValue) async -> Bool {
        guard let current = auth else {
            lastError = "请先登录或注册"
            return false
        }
        lastError = ""
        notice = ""
        let parsed: ParsedBackup
        switch BackupCodec.parsePayload(raw) {
        case .success(let value):
            parsed = value
        case .failure:
            lastError = "导入失败，文件格式不正确"
            return false
        }
        BackupCodec.saveLocalBackup(store: store)
        applying = true
        BackupCodec.applySnapshot(parsed.data, store: store)
        applying = false

        let snapshot = BackupCodec.buildCurrentSnapshot(store: store, includeWebdav: true)
        let localMeta = meta
        let baseRevision = localMeta?.userId == current.user.id ? (localMeta?.baseRevision ?? 0) : 0
        updateMeta(SyncMeta(userId: current.user.id, baseRevision: baseRevision, dirty: true, lastSyncedAt: localMeta?.lastSyncedAt))

        let result = await withBusy { () async -> String in
            do {
                return try await self.doPushSnapshot(snapshot, baseRevision: baseRevision)
            } catch {
                self.lastError = self.errorMessage(error, fallback: "上传云端数据失败")
                return "error"
            }
        }
        if result == "ok" {
            notice = "导入并上传云端成功，正在刷新页面"
            onDataApplied?()
            return true
        }
        return false
    }

    func resolveConflict(strategy: String) async {
        guard let currentConflict = conflict, auth != nil else { return }

        if strategy == "cloud" {
            guard let serverData = currentConflict.serverData else {
                lastError = "云端没有可恢复的数据"
                conflict = nil
                return
            }
            conflict = nil
            do {
                let localLeveling: LevelingData?
                if let stored = BackupCodec.readLocalLeveling(store: store) {
                    localLeveling = stored
                } else if let raw = currentConflict.localData["levelingData"] {
                    localLeveling = Normalization.normalizeLeveling(raw)
                } else {
                    localLeveling = nil
                }
                let mergedLeveling = Leveling.merge(
                    Normalization.normalizeLeveling(serverData["levelingData"]),
                    localLeveling
                )
                let data = serverData.setting("levelingData", to: Normalization.encode(mergedLeveling))
                try await applyCloudData(serverRevision: currentConflict.serverRevision, data: data)
            } catch {
                lastError = errorMessage(error, fallback: "应用云端数据失败")
            }
            return
        }

        let localSnapshot = BackupCodec.buildCurrentSnapshot(store: store, includeWebdav: true)
        let localLeveling = Normalization.normalizeLeveling(localSnapshot["levelingData"])
        let serverLeveling = currentConflict.serverData?["levelingData"].map { Normalization.normalizeLeveling($0) }
        let mergedLocalData = localSnapshot.setting("levelingData", to: Normalization.encode(Leveling.merge(localLeveling, serverLeveling)))

        let result = await withBusy { () async -> String in
            self.lastError = ""
            do {
                return try await self.doPushSnapshot(mergedLocalData, baseRevision: currentConflict.serverRevision)
            } catch {
                self.lastError = self.errorMessage(error, fallback: "覆盖云端失败")
                return "error"
            }
        }
        if result == "ok" {
            conflict = nil
            notice = "已用本机数据覆盖云端"
            onDataApplied?()
        }
    }

    func dismissConflict() {
        conflict = nil
    }

    func clearMessages() {
        lastError = ""
        notice = ""
    }

    func markDirtyForCurrentUser() {
        guard let current = auth else { return }
        localChangeVersion += 1
        if let localMeta = meta, localMeta.userId == current.user.id {
            if !localMeta.dirty {
                var next = localMeta
                next.dirty = true
                updateMeta(next)
            }
        } else {
            updateMeta(SyncMeta(userId: current.user.id, baseRevision: 0, dirty: true, lastSyncedAt: nil))
        }
    }

    func noteLocalChange() {
        guard !applying else { return }
        if !initialCheckDone {
            markDirtyForCurrentUser()
            pendingPush = true
            return
        }
        schedulePush()
    }

    func schedulePush() {
        guard auth != nil else { return }
        markDirtyForCurrentUser()
        pushTask?.cancel()
        pushTask = Task { [weak self] in
            try? await Task.sleep(for: .milliseconds(300))
            guard !Task.isCancelled else { return }
            await self?.runScheduledPush()
        }
    }

    private func runScheduledPush() async {
        guard auth != nil, conflict == nil else { return }
        if busy {
            try? await Task.sleep(for: .milliseconds(500))
            guard !Task.isCancelled else { return }
            await runScheduledPush()
            return
        }
        _ = await pushNow()
    }
}
