import SwiftUI

struct SettingsView: View {
    var body: some View {
        List {
            Section("账号与同步") {
                NavigationLink("账号") { AccountPanelView() }
                NavigationLink("云同步") { CloudSyncPanelView() }
                NavigationLink("同步诊断") { SyncDiagnosticsView() }
                NavigationLink("数据恢复") { DataRecoveryView() }
            }

            Section("关于") {
                HStack {
                    Text("版本")
                    Spacer()
                    Text(versionText)
                        .foregroundStyle(.secondary)
                }
            }
        }
        .scrollContentBackground(.hidden)
        .background(Color(.systemGroupedBackground))
        .navigationTitle("设置")
    }

    private var versionText: String {
        let version = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "3.0.0"
        return "Version \(version)"
    }
}
