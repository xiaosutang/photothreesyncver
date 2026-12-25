import SwiftUI
import UniformTypeIdentifiers

struct CloudSyncPanelView: View {
    @Environment(AppState.self) private var app
    @State private var username = ""
    @State private var password = ""
    @State private var isBusy = false
    @State private var formError = ""
    @State private var importError = ""
    @State private var showImporter = false
    @State private var showPostRegisterPrompt = false

    var body: some View {
        ScrollView {
            VStack(spacing: 16) {
                if let auth = app.sync.auth {
                    signedInContent(auth)
                } else {
                    signInContent
                }

                if !app.sync.lastError.isEmpty {
                    messageBanner(app.sync.lastError, color: .red)
                }
                if !app.sync.notice.isEmpty {
                    messageBanner(app.sync.notice, color: .secondary)
                }
                if !importError.isEmpty {
                    messageBanner(importError, color: .red)
                }
            }
            .padding(.horizontal, 16)
            .padding(.vertical, 12)
        }
        .navigationTitle("云同步")
        .screenBackground()
        .fileImporter(isPresented: $showImporter, allowedContentTypes: [.json]) { result in
            handleImportResult(result)
        }
        .alert("首次注册：导入旧版 JSON 备份并上传？", isPresented: $showPostRegisterPrompt) {
            Button("选择文件") { showImporter = true }
            Button("稍后", role: .cancel) {}
        } message: {
            Text("可选：选择之前导出的 JSON 备份文件，将导入本机并上传到云端。")
        }
        .task {
            await MainActor.run {
                if AccountManager.consumePostRegister() {
                    showPostRegisterPrompt = true
                }
            }
        }
    }

    @ViewBuilder
    private var signInContent: some View {
        SectionCard("登录 / 注册") {
            TextField("用户名", text: $username)
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()
                .textContentType(.username)
                .padding(14)
                .glassEffect(.regular, in: RoundedRectangle(cornerRadius: 16, style: .continuous))

            SecureField("密码", text: $password)
                .textContentType(.password)
                .padding(14)
                .glassEffect(.regular, in: RoundedRectangle(cornerRadius: 16, style: .continuous))

            if !formError.isEmpty {
                Text(formError)
                    .font(.footnote)
                    .foregroundStyle(.red)
            }

            Button {
                runAuth(register: false)
            } label: {
                if isBusy {
                    ProgressView()
                } else {
                    Text("登录")
                }
            }
            .buttonStyle(GlassPrimaryButtonStyle())
            .disabled(isBusy || username.trimmingCharacters(in: .whitespaces).isEmpty || password.isEmpty)

            Button {
                runAuth(register: true)
            } label: {
                Text("注册")
            }
            .buttonStyle(GlassSecondaryButtonStyle())
            .disabled(isBusy || username.trimmingCharacters(in: .whitespaces).isEmpty || password.isEmpty)
        }
    }

    @ViewBuilder
    private func signedInContent(_ auth: AuthState) -> some View {
        SectionCard("当前账号") {
            HStack {
                Text(auth.user.username)
                    .font(.headline)
                Spacer()
                Text("已登录")
                    .font(.footnote)
                    .foregroundStyle(.secondary)
            }
        }

        SectionCard("同步状态") {
            statusRow("云端版本", revisionText)
            statusRow("上次同步", CloudSupport.formatSyncTime(app.sync.meta?.lastSyncedAt))
            statusRow("上次检查", CloudSupport.formatSyncTime(app.sync.lastCheckedAt))
            statusRow("本地未同步修改", app.sync.meta?.dirty == true ? "有" : "无")
            if app.sync.isSyncing {
                HStack(spacing: 8) {
                    ProgressView()
                    Text("正在同步…")
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                }
            }
        }

        VStack(spacing: 10) {
            Button("立即同步") {
                Task { _ = await app.sync.pushNow() }
            }
            .buttonStyle(GlassPrimaryButtonStyle())
            .disabled(app.sync.isSyncing)

            Button("检查云端更新") {
                Task { await app.sync.checkCloud(silent: false, applyRemote: true) }
            }
            .buttonStyle(GlassSecondaryButtonStyle())
            .disabled(app.sync.isSyncing)

            Button("导入 JSON 并上传") {
                showImporter = true
            }
            .buttonStyle(GlassSecondaryButtonStyle())
            .disabled(app.sync.isSyncing)

            Button("退出登录") {
                Task { await app.logout() }
            }
            .buttonStyle(GlassSecondaryButtonStyle())
            .disabled(app.sync.isSyncing)
        }

        if let result = app.sync.lastPushResult {
            SectionCard("最近同步结果") {
                Text(result.message)
                    .font(.footnote)
                    .foregroundStyle(result.ok ? Color.secondary : Color.red)
                Text(CloudSupport.formatSyncTime(result.at))
                    .font(.caption2)
                    .foregroundStyle(.tertiary)
            }
        }
    }

    private var revisionText: String {
        if let revision = app.sync.status?.revision {
            return "r\(revision)"
        }
        if let revision = app.sync.meta?.baseRevision {
            return "r\(revision)"
        }
        return "未知"
    }

    private func statusRow(_ title: String, _ value: String) -> some View {
        HStack {
            Text(title)
                .font(.subheadline)
                .foregroundStyle(.secondary)
            Spacer()
            Text(value)
                .font(.subheadline)
        }
    }

    private func messageBanner(_ message: String, color: Color) -> some View {
        Text(message)
            .font(.footnote)
            .foregroundStyle(color)
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(12)
            .glassEffect(.regular, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
    }

    private func runAuth(register: Bool) {
        guard !isBusy else { return }
        isBusy = true
        formError = ""
        Task {
            let error: String?
            if register {
                error = await app.register(username: username, password: password)
            } else {
                error = await app.login(username: username, password: password)
            }
            if let error {
                formError = error
            } else {
                password = ""
                if register && AccountManager.consumePostRegister() {
                    showPostRegisterPrompt = true
                }
            }
            isBusy = false
        }
    }

    private func handleImportResult(_ result: Result<URL, Error>) {
        switch result {
        case .failure(let error):
            importError = error.localizedDescription
        case .success(let url):
            importError = ""
            Task {
                let scoped = url.startAccessingSecurityScopedResource()
                defer {
                    if scoped { url.stopAccessingSecurityScopedResource() }
                }
                do {
                    let data = try Data(contentsOf: url)
                    let raw = try JSONValue.decode(from: data)
                    let ok = await app.sync.importBackupAndPush(raw: raw)
                    if !ok {
                        importError = app.sync.lastError.isEmpty ? "导入失败，文件格式不正确" : app.sync.lastError
                    }
                } catch {
                    importError = "导入失败，文件格式不正确"
                }
            }
        }
    }
}
