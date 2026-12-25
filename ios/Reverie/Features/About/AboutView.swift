import SwiftUI

struct AboutView: View {
    @Environment(\.dismiss) private var dismiss

    private let changelog: [(date: String, items: [String])] = [
        ("2026-12-25", [
            "已修复云端数据实际一致时仍提示同步冲突的问题。",
            "同步冲突页新增具体差异字段展示，方便确认本机与云端的差异。",
            "已优化开屏动画，降低开屏时的发热和卡顿。",
            "已优化全屏看图左右滑动，改为类似 iOS 相册的分页滑动，不再有弹跳感。",
            "已修复隐藏图片信息后左右滑动又自动显示的问题，隐藏状态会保持。",
            "已优化图片加载与缓存：缩略图按显示尺寸加载，浏览相册和时间线更流畅。",
            "已修复打开全屏看图、左右切换时重复加载图片的问题，已加载过的图片会立即显示。",
            "已修复全屏看图横屏黑边和旋转后黑边变多的问题，图片完整显示并自动适配屏幕。",
            "已修复设置页更新日志未显示最新内容的问题。",
            "已优化按钮点击响应，整颗按钮区域都能一次点中，修复“加载更多”需要多次点击的问题。",
            "已修复全屏看图无法铺满屏幕的问题，横竖屏均全屏显示并隐藏系统覆盖层。",
            "已支持全屏看图左右滑动切换上一张/下一张。",
            "已更新应用图标为可爱的白色小团子抱拍立得照片。",
            "相册封面改为横向完整显示（模糊背景填充），不再裁剪且卡片位置固定。",
            "时间线、相册详情和空间详情改为分批加载，支持点击“加载更多”继续查看，规则与 Win 端一致。",
            "已修复开屏照片墙底部留白、滚动时出现黑色空缺的问题，开屏现在铺满全屏。",
            "已修复相册卡片、时间线缩略图错位、重叠和超出格子的显示问题。",
            "已优化启动和切换底部标签页的流畅度，改善打开初期卡顿。",
        ]),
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
                        Text("Version \(Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "3.1.0")")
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
