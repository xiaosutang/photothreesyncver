import SwiftUI

struct DataRecoveryView: View {
    @Environment(AppState.self) private var app
    @State private var exportURL: URL?
    @State private var message = ""
    @State private var showFirstConfirm = false
    @State private var showSecondConfirm = false

    var body: some View {
        ScrollView {
            VStack(spacing: 16) {
                SectionCard("导出本地数据") {
                    Text("导出所有账号保存在本机的数据，不包含登录令牌、账号会话和 WebDAV 密码。")
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                    Button("生成恢复文件") {
                        generateExport()
                    }
                    .buttonStyle(GlassPrimaryButtonStyle())

                    if let exportURL {
                        ShareLink(item: exportURL) {
                            Text("分享 / 保存恢复文件")
                        }
                        .buttonStyle(GlassPrimaryButtonStyle())
                    }
                }

                SectionCard("清除本地数据") {
                    Text("这会删除本机上保存的相册、图片链接、资料和设置，且无法撤销。建议先导出本地数据留底。")
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                    Button("清除本地数据") {
                        showFirstConfirm = true
                    }
                    .buttonStyle(GlassSecondaryButtonStyle())
                }

                if !message.isEmpty {
                    Text(message)
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .padding(12)
                        .glassEffect(.regular, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
                }
            }
            .padding(.horizontal, 16)
            .padding(.vertical, 12)
        }
        .navigationTitle("数据恢复")
        .screenBackground()
        .alert("确定清除本地数据吗？", isPresented: $showFirstConfirm) {
            Button("继续", role: .destructive) { showSecondConfirm = true }
            Button("取消", role: .cancel) {}
        } message: {
            Text("这会删除本机上保存的相册、图片链接、资料和设置，且无法撤销。")
        }
        .alert("请再次确认", isPresented: $showSecondConfirm) {
            Button("确认清除", role: .destructive) { clearData() }
            Button("取消", role: .cancel) {}
        } message: {
            Text("删除后只能从你之前导出的备份恢复。")
        }
    }

    private func generateExport() {
        let data = RecoveryService.exportData(store: app.store)
        do {
            let encoder = JSONEncoder()
            encoder.outputFormatting = [.prettyPrinted, .sortedKeys]
            let encoded = try encoder.encode(data)
            let url = FileManager.default.temporaryDirectory
                .appendingPathComponent("reverie-recovery-\(RecoveryService.localDateKey()).json")
            try encoded.write(to: url, options: .atomic)
            exportURL = url
            message = "恢复文件已生成，可通过上方按钮分享或保存。"
        } catch {
            message = "生成恢复文件失败"
        }
    }

    private func clearData() {
        let removed = RecoveryService.clearLocalData(store: app.store)
        app.reloadAfterLocalReset()
        message = "已清除本机数据（共 \(removed) 项）"
    }
}
