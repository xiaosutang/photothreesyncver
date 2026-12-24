import SwiftUI

struct SyncDiagnosticsView: View {
    @Environment(AppState.self) private var app
    @State private var result: CloudCompareResult?
    @State private var errorMessage = ""
    @State private var isLoading = false

    var body: some View {
        ScrollView {
            VStack(spacing: 16) {
                Button {
                    loadDiagnostics()
                } label: {
                    if isLoading {
                        ProgressView()
                    } else {
                        Text("生成诊断信息")
                    }
                }
                .buttonStyle(GlassPrimaryButtonStyle())
                .disabled(isLoading || app.sync.auth == nil)

                if app.sync.auth == nil {
                    Text("请先登录后查看同步诊断")
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                }

                if !errorMessage.isEmpty {
                    Text(errorMessage)
                        .font(.footnote)
                        .foregroundStyle(.red)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .padding(12)
                        .glassEffect(.regular, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
                }

                if let result {
                    SectionCard("云端版本") {
                        statusRow("版本", "r\(result.revision)")
                        statusRow("更新时间", CloudSupport.formatSyncTime(result.updatedAt))
                        statusRow("是否有数据", result.hasData ? "有" : "无")
                        if let device = result.updatedByDevice, !device.isEmpty {
                            statusRow("更新设备", device)
                        }
                    }

                    SectionCard("本机摘要") {
                        summaryRows(result.localSummary)
                    }

                    if let cloudSummary = result.cloudSummary {
                        SectionCard("云端摘要") {
                            summaryRows(cloudSummary)
                        }
                    } else {
                        SectionCard("云端摘要") {
                            Text("云端无数据")
                                .font(.footnote)
                                .foregroundStyle(.secondary)
                        }
                    }

                    SectionCard("字段对比") {
                        ForEach(result.fields) { field in
                            VStack(alignment: .leading, spacing: 4) {
                                HStack {
                                    Text(field.label)
                                        .font(.subheadline.weight(.medium))
                                    Spacer()
                                    Text(field.status == "same" ? "一致" : "不同")
                                        .font(.caption.weight(.medium))
                                        .foregroundStyle(field.status == "same" ? Color.secondary : Color.orange)
                                }
                                Text("本机：\(field.localValue)")
                                    .font(.caption)
                                    .foregroundStyle(.secondary)
                                Text("云端：\(field.cloudValue)")
                                    .font(.caption)
                                    .foregroundStyle(.secondary)
                                if let hint = field.hint, !hint.isEmpty {
                                    Text(hint)
                                        .font(.caption)
                                        .foregroundStyle(.orange)
                                }
                            }
                            if field.id != result.fields.last?.id {
                                Divider()
                            }
                        }
                    }
                }
            }
            .padding(.horizontal, 16)
            .padding(.vertical, 12)
        }
        .navigationTitle("同步诊断")
        .screenBackground()
    }

    private func statusRow(_ title: String, _ value: String) -> some View {
        HStack {
            Text(title)
                .font(.subheadline)
                .foregroundStyle(.secondary)
            Spacer()
            Text(value)
                .font(.subheadline)
                .multilineTextAlignment(.trailing)
        }
    }

    @ViewBuilder
    private func summaryRows(_ summary: SnapshotSummary) -> some View {
        statusRow("相册 / 图片 / 视频", "\(summary.albums) / \(summary.images) / \(summary.videos)")
        statusRow("文件夹 / 空间 / 回收站", "\(summary.folders) / \(summary.spaces) / \(summary.trash)")
        statusRow("等级 / 经验", "Lv.\(summary.level) · \(summary.totalXp) XP")
        statusRow("签到 / 经验记录", "\(summary.checkInDays) 天 / \(summary.xpHistoryCount) 条")
        statusRow("资料 / 主题", "\(summary.profileName) · \(summary.themeName)")
        statusRow("深浅模式", summary.mode)
        statusRow("数据大小", ByteCountFormatter.string(fromByteCount: Int64(summary.sizeBytes), countStyle: .file))
    }

    private func loadDiagnostics() {
        guard !isLoading else { return }
        isLoading = true
        errorMessage = ""
        Task {
            do {
                result = try await app.sync.compareCloud()
            } catch {
                errorMessage = (error as? APIError)?.message ?? "生成诊断信息失败"
            }
            isLoading = false
        }
    }
}
