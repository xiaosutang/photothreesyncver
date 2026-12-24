import SwiftUI

struct AccountPanelView: View {
    @Environment(AppState.self) private var app
    @State private var username = ""
    @State private var password = ""
    @State private var isBusy = false
    @State private var errorMessage = ""
    @State private var devices: [CloudDevice] = []
    @State private var devicesError = ""
    @State private var loadingDevices = false

    var body: some View {
        ScrollView {
            VStack(spacing: 16) {
                currentIdentityCard
                rememberedAccountsCard
                addAccountCard
                actionButtons
                devicesCard

                if !errorMessage.isEmpty {
                    messageBanner(errorMessage, color: .red)
                }
                if !devicesError.isEmpty {
                    messageBanner(devicesError, color: .red)
                }
            }
            .padding(.horizontal, 16)
            .padding(.vertical, 12)
        }
        .navigationTitle("账号")
        .screenBackground()
        .task(id: app.sync.auth?.user.id) {
            await loadDevices()
        }
    }

    private var currentIdentityCard: some View {
        SectionCard("当前身份") {
            if let userId = app.identity.userId, app.identity.kind == "account" {
                HStack {
                    VStack(alignment: .leading, spacing: 4) {
                        Text(app.identity.username ?? app.accountManager.getRememberedAccounts().first(where: { $0.userId == userId })?.username ?? "账号")
                            .font(.headline)
                        Text(userId)
                            .font(.caption)
                            .foregroundStyle(.secondary)
                    }
                    Spacer()
                    Text("账号")
                        .font(.caption.weight(.medium))
                        .padding(.horizontal, 10)
                        .padding(.vertical, 4)
                        .glassEffect(.regular, in: Capsule())
                }
            } else {
                HStack {
                    Text("游客")
                        .font(.headline)
                    Spacer()
                    Text("本机数据")
                        .font(.caption)
                        .foregroundStyle(.secondary)
                }
            }
        }
    }

    private var rememberedAccountsCard: some View {
        let accounts = app.accountManager.getRememberedAccounts()
        return SectionCard("记住的账号") {
            if accounts.isEmpty {
                Text("暂无记住的账号")
                    .font(.footnote)
                    .foregroundStyle(.secondary)
            } else {
                ForEach(accounts) { account in
                    VStack(spacing: 8) {
                        HStack {
                            Text(account.username)
                                .font(.subheadline.weight(.medium))
                            if app.identity.kind == "account" && app.identity.userId == account.userId {
                                Text("当前")
                                    .font(.caption2.weight(.medium))
                                    .padding(.horizontal, 8)
                                    .padding(.vertical, 2)
                                    .glassEffect(.regular, in: Capsule())
                            }
                            Spacer()
                            Button("切换") {
                                switchAccount(account.userId)
                            }
                            .buttonStyle(.bordered)
                            .controlSize(.small)
                            Button("移除", role: .destructive) {
                                Task {
                                    await app.forgetAccount(userId: account.userId)
                                    await loadDevices()
                                }
                            }
                            .buttonStyle(.bordered)
                            .controlSize(.small)
                        }
                    }
                    if account.userId != accounts.last?.userId {
                        Divider()
                    }
                }
            }
        }
    }

    private var addAccountCard: some View {
        SectionCard("添加 / 登录账号") {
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

            HStack(spacing: 10) {
                Button("登录并添加") {
                    addAccount(register: false)
                }
                .buttonStyle(GlassPrimaryButtonStyle())
                .disabled(isBusy || username.trimmingCharacters(in: .whitespaces).isEmpty || password.isEmpty)

                Button("注册并添加") {
                    addAccount(register: true)
                }
                .buttonStyle(GlassSecondaryButtonStyle())
                .disabled(isBusy || username.trimmingCharacters(in: .whitespaces).isEmpty || password.isEmpty)
            }
        }
    }

    private var actionButtons: some View {
        VStack(spacing: 10) {
            if app.identity.kind == "account" {
                Button("切回游客") {
                    app.switchToGuest()
                }
                .buttonStyle(GlassSecondaryButtonStyle())

                Button("退出当前账号") {
                    Task {
                        await app.logout()
                        await loadDevices()
                    }
                }
                .buttonStyle(GlassSecondaryButtonStyle())
            }
        }
    }

    private var devicesCard: some View {
        SectionCard("登录设备") {
            if loadingDevices {
                HStack(spacing: 8) {
                    ProgressView()
                    Text("正在读取登录设备…")
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                }
            } else if devices.isEmpty {
                Text("暂无登录设备记录")
                    .font(.footnote)
                    .foregroundStyle(.secondary)
            } else {
                ForEach(devices) { device in
                    VStack(alignment: .leading, spacing: 4) {
                        HStack {
                            Text(device.deviceName?.isEmpty == false ? device.deviceName! : "未知设备")
                                .font(.subheadline.weight(.medium))
                            Spacer()
                            if let count = device.loginCount {
                                Text("登录 \(count) 次")
                                    .font(.caption)
                                    .foregroundStyle(.secondary)
                            }
                        }
                        if let ip = device.ip, !ip.isEmpty {
                            Text(ip)
                                .font(.caption)
                                .foregroundStyle(.secondary)
                        }
                        if let lastSeen = device.lastSeenAt {
                            Text("最近活跃：\(CloudSupport.formatSyncTime(lastSeen))")
                                .font(.caption)
                                .foregroundStyle(.tertiary)
                        }
                    }
                    if device.deviceId != devices.last?.deviceId {
                        Divider()
                    }
                }
            }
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

    private func switchAccount(_ userId: String) {
        errorMessage = app.switchToAccount(userId: userId) ?? ""
    }

    private func addAccount(register: Bool) {
        guard !isBusy else { return }
        isBusy = true
        errorMessage = ""
        Task {
            let error: String?
            if register {
                error = await app.register(username: username, password: password)
            } else {
                error = await app.login(username: username, password: password)
            }
            if let error {
                errorMessage = error
            } else {
                username = ""
                password = ""
                await loadDevices()
            }
            isBusy = false
        }
    }

    private func loadDevices() async {
        guard app.sync.auth != nil else {
            devices = []
            devicesError = ""
            return
        }
        loadingDevices = true
        devicesError = ""
        do {
            devices = try await app.sync.listDevices()
        } catch {
            devices = []
            devicesError = (error as? APIError)?.message ?? "读取登录设备失败"
        }
        loadingDevices = false
    }
}
