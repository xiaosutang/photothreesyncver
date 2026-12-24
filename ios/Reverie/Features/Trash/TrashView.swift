import SwiftUI

struct TrashView: View {
    @Environment(AppState.self) private var app
    @State private var showEmptyConfirm = false

    var body: some View {
        ScrollView {
            VStack(spacing: 12) {
                if app.library.trash.isEmpty {
                    VStack(spacing: 10) {
                        Image(systemName: "trash")
                            .font(.system(size: 40))
                            .foregroundStyle(.secondary)
                        Text("回收站是空的")
                            .font(.headline)
                        Text("删除的相册和媒体会在这里保留 30 天。")
                            .font(.footnote)
                            .foregroundStyle(.secondary)
                    }
                    .padding(.top, 120)
                } else {
                    ForEach(app.library.trash) { entry in
                        trashRow(entry)
                    }
                }
            }
            .padding(.horizontal, 16)
            .padding(.vertical, 12)
        }
        .navigationTitle("回收站")
        .screenBackground()
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Menu {
                    Button("清理过期项") {
                        app.library.purgeExpiredTrash()
                    }
                    Button(role: .destructive) {
                        showEmptyConfirm = true
                    } label: {
                        Label("清空回收站", systemImage: "trash")
                    }
                } label: {
                    Image(systemName: "ellipsis.circle")
                }
            }
        }
        .alert("清空回收站", isPresented: $showEmptyConfirm) {
            Button("清空", role: .destructive) {
                app.library.emptyTrash()
            }
            Button("取消", role: .cancel) {}
        } message: {
            Text("清空后无法恢复，确定继续吗？")
        }
    }

    private func trashRow(_ entry: TrashEntry) -> some View {
        let remaining = TrashUtils.remainingDays(entry)
        return HStack(spacing: 12) {
            Group {
                if let url = entry.image?.url {
                    RemoteImageView(url: url)
                } else if let url = entry.album?.coverUrl ?? entry.album?.images.first?.url {
                    RemoteImageView(url: url)
                } else {
                    ZStack {
                        Color.gray.opacity(0.12)
                        Image(systemName: entry.type == "album" ? "rectangle.stack" : "photo")
                            .foregroundStyle(.secondary)
                    }
                }
            }
            .frame(width: 56, height: 56)
            .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))

            VStack(alignment: .leading, spacing: 4) {
                Text(title(entry))
                    .font(.subheadline.weight(.semibold))
                    .lineLimit(1)
                if let subtitle = subtitle(entry) {
                    Text(subtitle)
                        .font(.caption)
                        .foregroundStyle(.secondary)
                        .lineLimit(1)
                }
                Text("删除于 \(DateUtils.formatDisplayDate(entry.deletedAt)) · 剩余 \(remaining) 天")
                    .font(.caption2)
                    .foregroundStyle(.tertiary)
            }

            Spacer()

            VStack(spacing: 6) {
                Button("恢复") {
                    app.library.restoreTrash(id: entry.id)
                }
                .buttonStyle(.bordered)
                .controlSize(.small)
                Button("删除", role: .destructive) {
                    app.library.permanentlyDeleteTrash(id: entry.id)
                }
                .buttonStyle(.bordered)
                .controlSize(.small)
            }
        }
        .padding(12)
        .glassCard(cornerRadius: 18)
    }

    private func title(_ entry: TrashEntry) -> String {
        if entry.type == "album" {
            return entry.album?.name ?? "相册"
        }
        let title = entry.image?.title.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        return title.isEmpty ? "未命名媒体" : title
    }

    private func subtitle(_ entry: TrashEntry) -> String? {
        if entry.type == "album" {
            let count = entry.album?.images.count ?? 0
            return "相册 · \(count) 项媒体"
        }
        if let albumName = entry.albumName, !albumName.isEmpty {
            return "来自「\(albumName)」"
        }
        return nil
    }
}
