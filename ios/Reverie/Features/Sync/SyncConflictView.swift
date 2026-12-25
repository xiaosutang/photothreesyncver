import SwiftUI

struct SyncConflictView: View {
    @Environment(AppState.self) private var app
    @State private var isResolving = false

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 16) {
                    if let conflict = app.sync.conflict {
                        let diffs = SyncDiagnostics.compare(local: conflict.localData, cloud: conflict.serverData)
                            .filter { $0.status == "different" }
                        SectionCard("冲突说明") {
                            Text(conflictTitle(conflict))
                                .font(.subheadline)
                            Text("云端版本：r\(conflict.serverRevision)")
                                .font(.footnote)
                                .foregroundStyle(.secondary)
                            Text("云端更新时间：\(CloudSupport.formatSyncTime(conflict.serverUpdatedAt))")
                                .font(.footnote)
                                .foregroundStyle(.secondary)
                        }

                        SectionCard("本机数据") {
                            summaryView(SyncDiagnostics.summarize(conflict.localData))
                        }

                        SectionCard("云端数据") {
                            summaryView(cloudSummary(conflict))
                        }

                        SectionCard("差异字段") {
                            if diffs.isEmpty {
                                Text("未发现字段差异")
                                    .font(.footnote)
                                    .foregroundStyle(.secondary)
                            } else {
                                VStack(alignment: .leading, spacing: 10) {
                                    ForEach(diffs) { field in
                                        VStack(alignment: .leading, spacing: 3) {
                                            Text(field.label)
                                                .font(.footnote.weight(.semibold))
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
                                    }
                                }
                            }
                        }

                        VStack(spacing: 10) {
                            Button("使用云端数据") {
                                resolve("cloud")
                            }
                            .buttonStyle(GlassPrimaryButtonStyle())
                            .disabled(isResolving)

                            Button("保留本机数据") {
                                resolve("local")
                            }
                            .buttonStyle(GlassSecondaryButtonStyle())
                            .disabled(isResolving)

                            Button("稍后处理") {
                                app.sync.dismissConflict()
                            }
                            .buttonStyle(GlassSecondaryButtonStyle())
                            .disabled(isResolving)
                        }

                        if !app.sync.lastError.isEmpty {
                            Text(app.sync.lastError)
                                .font(.footnote)
                                .foregroundStyle(.red)
                        }
                    } else {
                        Text("当前没有同步冲突")
                            .foregroundStyle(.secondary)
                    }
                }
                .padding(.horizontal, 16)
                .padding(.vertical, 12)
            }
            .navigationTitle("同步冲突")
            .screenBackground()
        }
    }

    private func conflictTitle(_ conflict: SyncConflict) -> String {
        switch conflict.reason {
        case "push": return "上传时发现云端已有新版本，请选择保留云端还是本机。"
        case "check": return "检查云端时发现云端有新版本，本机也有未同步修改，请选择保留哪一份。"
        case "login": return "登录时发现云端与本机数据不一致，请选择保留哪一份。"
        default: return "云端与本机数据不一致，请选择保留哪一份。"
        }
    }

    private func cloudSummary(_ conflict: SyncConflict) -> SnapshotSummary? {
        guard let data = conflict.serverData else { return nil }
        return SyncDiagnostics.summarize(data)
    }

    @ViewBuilder
    private func summaryView(_ summary: SnapshotSummary?) -> some View {
        if let summary {
            VStack(alignment: .leading, spacing: 4) {
                Text("\(summary.albums) 个相册 · \(summary.images) 图 · \(summary.videos) 视频")
                Text("\(summary.folders) 个文件夹 · \(summary.spaces) 个空间 · \(summary.trash) 项回收站")
                Text("Lv.\(summary.level) · \(summary.totalXp) XP · 签到 \(summary.checkInDays) 天")
                Text("资料：\(summary.profileName) · 主题：\(summary.themeName)（\(summary.mode)）")
            }
            .font(.footnote)
            .foregroundStyle(.secondary)
        } else {
            Text("无可用数据")
                .font(.footnote)
                .foregroundStyle(.secondary)
        }
    }

    private func resolve(_ strategy: String) {
        guard !isResolving else { return }
        isResolving = true
        Task {
            await app.sync.resolveConflict(strategy: strategy)
            isResolving = false
        }
    }
}
