import SwiftUI

struct ProfileHomeView: View {
    @Environment(AppState.self) private var app

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 16) {
                    SectionCard {
                        HStack(spacing: 14) {
                            Image(systemName: "person.crop.circle.fill")
                                .font(.system(size: 44))
                                .foregroundStyle(.secondary)
                            VStack(alignment: .leading, spacing: 4) {
                                Text(displayName)
                                    .font(.headline)
                                Text(identitySubtitle)
                                    .font(.footnote)
                                    .foregroundStyle(.secondary)
                            }
                            Spacer()
                        }
                    }

                    SectionCard("账号与同步") {
                        NavigationLink {
                            AccountPanelView()
                        } label: {
                            SettingsRow(icon: "person.2", title: "账号")
                        }
                        Divider()
                        NavigationLink {
                            CloudSyncPanelView()
                        } label: {
                            SettingsRow(icon: "icloud", title: "云同步")
                        }
                        Divider()
                        NavigationLink {
                            SyncDiagnosticsView()
                        } label: {
                            SettingsRow(icon: "stethoscope", title: "同步诊断")
                        }
                    }

                    SectionCard("设置") {
                        NavigationLink {
                            SettingsView()
                        } label: {
                            SettingsRow(icon: "gearshape", title: "设置")
                        }
                    }
                }
                .padding(.horizontal, 16)
                .padding(.vertical, 12)
            }
            .navigationTitle("我的")
            .screenBackground()
        }
    }

    private var displayName: String {
        if let userId = app.identity.userId {
            return app.accountManager.getRememberedAccounts().first(where: { $0.userId == userId })?.username
                ?? app.identity.username
                ?? "账号"
        }
        return "游客"
    }

    private var identitySubtitle: String {
        if app.identity.kind == "account" {
            return app.sync.auth == nil ? "未登录" : "已登录账号"
        }
        return "本机游客数据"
    }
}

struct SettingsRow: View {
    let icon: String
    let title: String

    var body: some View {
        HStack(spacing: 12) {
            Image(systemName: icon)
                .frame(width: 24)
                .foregroundStyle(.secondary)
            Text(title)
                .foregroundStyle(.primary)
            Spacer()
            Image(systemName: "chevron.right")
                .font(.footnote.weight(.semibold))
                .foregroundStyle(.tertiary)
        }
        .contentShape(Rectangle())
    }
}
