import SwiftUI

struct AboutView: View {
    @Environment(\.dismiss) private var dismiss

    private let changelog: [(date: String, items: [String])] = [
        ("2026-12-24", [
            "从 Win 端迁移了本地数据存储、账号体系、登录/注册/账号切换、云同步、冲突处理、同步诊断和登录设备列表。",
            "迁移了相册、文件夹、媒体查看、批量导入、时间线、空间、回收站、统计签到、主题外观、数据备份、WebDAV 和沉浸欣赏等功能。",
            "界面使用 SwiftUI + iOS 26 原生 Liquid Glass 重写。",
        ]),
    ]

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    SectionCard("使用帮助") {
                        Text("时光集 · Reverie 用于收藏图片与视频链接。")
                            .font(.subheadline)
                        Text("添加媒体：进入相册后点击右上角，可单个添加 URL 或每行一个批量导入。")
                            .font(.footnote)
                            .foregroundStyle(.secondary)
                        Text("云同步：登录账号后自动同步到云端，多设备共用同一份数据；本机修改会在 300ms 后自动上传。")
                            .font(.footnote)
                            .foregroundStyle(.secondary)
                        Text("回收站：删除的相册和媒体保留 30 天，可恢复或永久删除。")
                            .font(.footnote)
                            .foregroundStyle(.secondary)
                        Text("数据管理：可在设置中导出/导入 JSON 备份，也可使用 WebDAV 云备份。")
                            .font(.footnote)
                            .foregroundStyle(.secondary)
                    }

                    ForEach(changelog.indices, id: \.self) { index in
                        let entry = changelog[index]
                        SectionCard("更新日志 · \(entry.date)") {
                            ForEach(entry.items, id: \.self) { item in
                                Text("· \(item)")
                                    .font(.footnote)
                                    .foregroundStyle(.secondary)
                            }
                        }
                    }

                    SectionCard("关于") {
                        Text("时光集 · Reverie")
                            .font(.headline)
                        Text("Version \(Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "3.0.0")")
                            .font(.footnote)
                            .foregroundStyle(.secondary)
                    }
                }
                .padding(.horizontal, 16)
                .padding(.vertical, 12)
            }
            .navigationTitle("更新日志与帮助")
            .screenBackground()
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("完成") { dismiss() }
                }
            }
        }
    }
}
