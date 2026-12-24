import SwiftUI
import UIKit

struct ProfileHomeView: View {
    @Environment(AppState.self) private var app
    @State private var showEditProfile = false

    private var displayName: String {
        let name = app.library.profile.name.trimmingCharacters(in: .whitespacesAndNewlines)
        if !name.isEmpty { return name }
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

    private var levelInfo: LevelingResult {
        Leveling.calculateLevel(app.library.leveling.totalXp)
    }

    private var avatarURL: String? {
        let url = app.library.profile.avatarUrl.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !url.isEmpty, !url.contains("placeholder") else { return nil }
        return url
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 16) {
                    SectionCard {
                        HStack(spacing: 14) {
                            Group {
                                if let avatarURL {
                                    RemoteImageView(url: avatarURL)
                                } else {
                                    Image(systemName: "person.crop.circle.fill")
                                        .font(.system(size: 44))
                                        .foregroundStyle(.secondary)
                                }
                            }
                            .frame(width: 60, height: 60)
                            .clipShape(Circle())

                            VStack(alignment: .leading, spacing: 4) {
                                Text(displayName)
                                    .font(.headline)
                                if !app.library.profile.signature.isEmpty {
                                    Text(app.library.profile.signature)
                                        .font(.footnote)
                                        .foregroundStyle(.secondary)
                                        .lineLimit(2)
                                }
                                HStack(spacing: 8) {
                                    Text("Lv.\(levelInfo.level)")
                                        .font(.caption.weight(.semibold))
                                        .foregroundStyle(app.library.palette.primary)
                                    Text("\(app.library.leveling.totalXp) XP")
                                        .font(.caption)
                                        .foregroundStyle(.secondary)
                                    Text("· \(identitySubtitle)")
                                        .font(.caption)
                                        .foregroundStyle(.tertiary)
                                }
                            }
                            Spacer()
                            Button("编辑") {
                                showEditProfile = true
                            }
                            .buttonStyle(.bordered)
                            .controlSize(.small)
                        }
                    }

                    SectionCard("我的内容") {
                        NavigationLink {
                            SpacesView()
                        } label: {
                            SettingsRow(icon: "square.stack.3d.up", title: "空间")
                        }
                        Divider()
                        NavigationLink {
                            TrashView()
                        } label: {
                            SettingsRow(icon: "trash", title: "回收站")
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
                        Divider()
                        NavigationLink {
                            DataRecoveryView()
                        } label: {
                            SettingsRow(icon: "arrow.counterclockwise", title: "数据恢复")
                        }
                    }
                }
                .padding(.horizontal, 16)
                .padding(.vertical, 12)
            }
            .navigationTitle("我的")
            .screenBackground()
            .sheet(isPresented: $showEditProfile) {
                ProfileEditorView()
            }
        }
    }
}

struct ProfileEditorView: View {
    @Environment(AppState.self) private var app
    @Environment(\.dismiss) private var dismiss
    @State private var name: String
    @State private var signature: String
    @State private var avatarUrl: String
    @State private var message = ""

    init() {
        _name = State(initialValue: "")
        _signature = State(initialValue: "")
        _avatarUrl = State(initialValue: "")
    }

    var body: some View {
        NavigationStack {
            Form {
                Section("个人资料") {
                    TextField("昵称", text: $name)
                    TextField("签名", text: $signature)
                    TextField("头像 URL 或 data URL", text: $avatarUrl)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                }
                if !message.isEmpty {
                    Section {
                        Text(message)
                            .font(.footnote)
                            .foregroundStyle(.secondary)
                    }
                }
                Section {
                    Text("头像链接若为 data:image 格式，会在保存时自动压缩。")
                        .font(.caption)
                        .foregroundStyle(.secondary)
                }
            }
            .navigationTitle("编辑资料")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("取消") { dismiss() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("保存") {
                        let compressedAvatar = compressAvatarIfNeeded(avatarUrl.trimmingCharacters(in: .whitespacesAndNewlines))
                        var next = app.library.profile
                        next.name = name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty ? "游客" : name.trimmingCharacters(in: .whitespacesAndNewlines)
                        next.signature = signature
                        next.avatarUrl = compressedAvatar
                        app.library.updateProfile(next)
                        dismiss()
                    }
                }
            }
            .onAppear {
                name = app.library.profile.name
                signature = app.library.profile.signature
                avatarUrl = app.library.profile.avatarUrl.contains("placeholder") ? "" : app.library.profile.avatarUrl
            }
        }
    }

    private func compressAvatarIfNeeded(_ input: String) -> String {
        guard input.hasPrefix("data:image"), let commaIndex = input.firstIndex(of: ",") else {
            return input
        }
        let base64 = String(input[input.index(after: commaIndex)...])
        guard let data = Data(base64Encoded: base64), let image = UIImage(data: data) else {
            return input
        }
        let maxSide: CGFloat = 256
        let ratio = min(1, maxSide / max(image.size.width, image.size.height))
        let targetSize = CGSize(width: max(1, image.size.width * ratio), height: max(1, image.size.height * ratio))
        let renderer = UIGraphicsImageRenderer(size: targetSize)
        let resized = renderer.image { _ in
            image.draw(in: CGRect(origin: .zero, size: targetSize))
        }
        guard let jpeg = resized.jpegData(compressionQuality: 0.8) else { return input }
        return "data:image/jpeg;base64," + jpeg.base64EncodedString()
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
