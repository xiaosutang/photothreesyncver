import SwiftUI
import UIKit

struct SpacesView: View {
    @Environment(AppState.self) private var app
    @State private var showAdd = false
    @State private var editingSpace: SpaceItem?
    @State private var spaceToDelete: SpaceItem?

    private var columns: [GridItem] {
        app.library.spaceLayout == .grid
            ? [GridItem(.flexible(), spacing: 12), GridItem(.flexible(), spacing: 12)]
            : [GridItem(.flexible(), spacing: 12)]
    }

    var body: some View {
        ScrollView {
            LazyVGrid(columns: columns, spacing: 12) {
                ForEach(app.library.spaces) { space in
                    NavigationLink {
                        SpaceDetailView(spaceId: space.id)
                    } label: {
                        SpaceCard(space: space)
                    }
                    .buttonStyle(.plain)
                    .contextMenu {
                        Button("编辑空间") { editingSpace = space }
                        Button("删除空间", role: .destructive) { spaceToDelete = space }
                    }
                }
            }
            .padding(.horizontal, 16)
            .padding(.vertical, 12)
        }
        .navigationTitle("空间")
        .screenBackground()
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Button {
                    showAdd = true
                } label: {
                    Image(systemName: "plus")
                }
            }
        }
        .sheet(isPresented: $showAdd) {
            SpaceEditorView(space: nil)
        }
        .sheet(item: $editingSpace) { space in
            SpaceEditorView(space: space)
        }
        .alert("删除空间", isPresented: Binding(get: { spaceToDelete != nil }, set: { if !$0 { spaceToDelete = nil } })) {
            Button("删除", role: .destructive) {
                if let space = spaceToDelete {
                    app.library.deleteSpace(id: space.id)
                }
                spaceToDelete = nil
            }
            Button("取消", role: .cancel) { spaceToDelete = nil }
        } message: {
            Text("空间内的媒体仍会保留在原相册中。")
        }
    }
}

struct SpaceCard: View {
    @Environment(AppState.self) private var app
    let space: SpaceItem

    var body: some View {
        let refs = app.library.images(inSpace: space.id)
        let cover = (space.coverUrl?.isEmpty == false ? space.coverUrl : nil) ?? refs.first?.image.url
        HStack(spacing: 12) {
            Group {
                if let coverURL = cover, !coverURL.isEmpty {
                    RemoteImageView(url: coverURL)
                } else {
                    ZStack {
                        Color(hex: space.accent ?? "#6B7A8F").opacity(0.25)
                        Text(String(space.name.prefix(1)))
                            .font(.title2.weight(.bold))
                            .foregroundStyle(Color(hex: space.accent ?? "#6B7A8F"))
                    }
                }
            }
            .frame(width: 64, height: 64)
            .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))

            VStack(alignment: .leading, spacing: 4) {
                Text(space.name)
                    .font(.headline)
                if !space.description.isEmpty {
                    Text(space.description)
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                        .lineLimit(2)
                }
                Text("\(refs.count) 项媒体")
                    .font(.caption)
                    .foregroundStyle(.tertiary)
            }
            Spacer()
        }
        .padding(12)
        .glassCard(cornerRadius: 20)
    }
}

struct SpaceEditorView: View {
    @Environment(AppState.self) private var app
    @Environment(\.dismiss) private var dismiss
    let space: SpaceItem?
    @State private var name: String
    @State private var description: String
    @State private var coverUrl: String
    @State private var accent: String

    private static let accents = ["#B86B4B", "#B75D69", "#6B7A8F", "#B08A3E", "#5F7A61", "#8A817C"]

    init(space: SpaceItem?) {
        self.space = space
        _name = State(initialValue: space?.name ?? "")
        _description = State(initialValue: space?.description ?? "")
        _coverUrl = State(initialValue: space?.coverUrl ?? "")
        _accent = State(initialValue: space?.accent ?? Self.accents[0])
    }

    var body: some View {
        NavigationStack {
            Form {
                Section("空间信息") {
                    TextField("空间名称", text: $name)
                    TextField("描述", text: $description)
                    TextField("封面图片 URL（可选）", text: $coverUrl)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                }
                Section("强调色") {
                    LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 10), count: 6), spacing: 10) {
                        ForEach(Self.accents, id: \.self) { hex in
                            Button {
                                accent = hex
                            } label: {
                                Circle()
                                    .fill(Color(hex: hex))
                                    .frame(width: 32, height: 32)
                                    .overlay(
                                        Circle()
                                            .strokeBorder(.primary, lineWidth: accent == hex ? 2 : 0)
                                    )
                            }
                            .buttonStyle(.plain)
                        }
                    }
                }
            }
            .navigationTitle(space == nil ? "新建空间" : "编辑空间")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("取消") { dismiss() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("保存") {
                        let trimmed = name.trimmingCharacters(in: .whitespacesAndNewlines)
                        guard !trimmed.isEmpty else { return }
                        if let space {
                            app.library.updateSpace(id: space.id, name: trimmed, description: description, coverUrl: coverUrl, accent: accent)
                        } else {
                            app.library.addSpace(name: trimmed, description: description, coverUrl: coverUrl, accent: accent)
                        }
                        dismiss()
                    }
                    .disabled(name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                }
            }
        }
    }
}

struct SpaceDetailView: View {
    @Environment(AppState.self) private var app
    @Environment(\.dismiss) private var dismiss
    let spaceId: String

    @State private var showEdit = false
    @State private var showAdd = false
    @State private var viewerImages: [MediaItem] = []
    @State private var viewerIndex: Int?
    @State private var showDeleteConfirm = false
    @State private var visibleCount = 24
    private let pageSize = 24

    private var space: SpaceItem? {
        app.library.spaces.first(where: { $0.id == spaceId })
    }

    var body: some View {
        Group {
            if let space {
                let refs = app.library.images(inSpace: spaceId)
                let visibleRefs = Array(refs.prefix(visibleCount))
                ScrollView {
                    VStack(alignment: .leading, spacing: 14) {
                        VStack(alignment: .leading, spacing: 6) {
                            HStack {
                                Text(space.name)
                                    .font(.title2.weight(.bold))
                                Spacer()
                                Text("\(refs.count) 项")
                                    .font(.footnote)
                                    .foregroundStyle(.secondary)
                            }
                            if !space.description.isEmpty {
                                Text(space.description)
                                    .font(.subheadline)
                                    .foregroundStyle(.secondary)
                            }
                        }
                        .padding(.horizontal, 4)

                        if refs.isEmpty {
                            VStack(spacing: 10) {
                                Image(systemName: "square.stack.3d.up")
                                    .font(.system(size: 38))
                                    .foregroundStyle(.secondary)
                                Text("这个空间还没有媒体")
                                    .font(.headline)
                                Text("点击右上角添加媒体到这个空间。")
                                    .font(.footnote)
                                    .foregroundStyle(.secondary)
                            }
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 48)
                        } else {
                            let columns = Array(repeating: GridItem(.flexible(), spacing: 6), count: max(2, app.library.gridSize))
                            LazyVGrid(columns: columns, spacing: 6) {
                                ForEach(visibleRefs) { ref in
                                    MediaThumbnail(image: ref.image, cornerRadius: 10)
                                        .aspectRatio(1, contentMode: .fit)
                                        .contentShape(Rectangle())
                                        .onTapGesture {
                                            let images = refs.map(\.image)
                                            viewerImages = images
                                            viewerIndex = images.firstIndex(where: { $0.id == ref.image.id })
                                        }
                                        .contextMenu {
                                            Button("从空间移除", role: .destructive) {
                                                app.library.removeImageFromSpace(spaceId: spaceId, albumId: ref.albumId, imageId: ref.image.id)
                                            }
                                            Button("复制链接") {
                                                UIPasteboard.general.string = ref.image.url
                                                app.library.showToast("已复制链接")
                                            }
                                        }
                                }
                            }
                            if visibleCount < refs.count {
                                Button("加载更多（剩余 \(refs.count - visibleCount) 项）") {
                                    visibleCount += pageSize
                                }
                                .buttonStyle(GlassSecondaryButtonStyle())
                                .frame(maxWidth: .infinity)
                                .padding(.top, 4)
                            }
                        }
                    }
                    .padding(.horizontal, 12)
                    .padding(.vertical, 12)
                }
                .navigationTitle(space.name)
                .navigationBarTitleDisplayMode(.inline)
                .screenBackground()
                .toolbar {
                    ToolbarItem(placement: .topBarTrailing) {
                        Menu {
                            Button("添加媒体到空间", systemImage: "plus.rectangle.on.rectangle") { showAdd = true }
                            Button("编辑空间", systemImage: "pencil") { showEdit = true }
                            Divider()
                            Button(role: .destructive) {
                                showDeleteConfirm = true
                            } label: {
                                Label("删除空间", systemImage: "trash")
                            }
                        } label: {
                            Image(systemName: "ellipsis.circle")
                        }
                    }
                }
                .sheet(isPresented: $showEdit) {
                    SpaceEditorView(space: space)
                }
                .sheet(isPresented: $showAdd) {
                    AddImageView(fixedAlbumId: nil, presetSpaceIds: [spaceId])
                }
                .alert("删除空间", isPresented: $showDeleteConfirm) {
                    Button("删除", role: .destructive) {
                        app.library.deleteSpace(id: spaceId)
                        dismiss()
                    }
                    Button("取消", role: .cancel) {}
                } message: {
                    Text("空间内的媒体仍会保留在原相册中。")
                }
                .fullScreenCover(isPresented: Binding(
                    get: { viewerIndex != nil },
                    set: { if !$0 { viewerIndex = nil } }
                )) {
                    if let index = viewerIndex {
                        ImageViewer(images: viewerImages, initialIndex: index)
                    }
                }
            } else {
                Text("空间不存在")
                    .foregroundStyle(.secondary)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .screenBackground()
            }
        }
    }
}
