import SwiftUI
import UIKit

struct AlbumDetailView: View {
    @Environment(AppState.self) private var app
    @Environment(\.dismiss) private var dismiss
    let albumId: String

    @State private var reverseOrder = false
    @State private var filter = MediaFilterState.default
    @State private var showFilter = false
    @State private var visibleCount = 15
    private let pageSize = 15
    @State private var selectionMode = false
    @State private var selectedIds = Set<String>()
    @State private var showAddImage = false
    @State private var showBatchImport = false
    @State private var showEditAlbum = false
    @State private var editingImage: MediaItem?
    @State private var showMove = false
    @State private var showDeleteImagesConfirm = false
    @State private var showDeleteAlbumConfirm = false
    @State private var viewerIndex: Int?

    private var album: Album? {
        app.library.albums.first(where: { $0.id == albumId })
    }

    private var effectiveMode: String {
        album?.viewSettings?.mode ?? "grid"
    }

    private var effectiveGridSize: Int {
        album?.viewSettings?.gridSize ?? app.library.gridSize
    }

    private var filteredImages: [MediaItem] {
        guard let album else { return [] }
        let filtered = MediaFiltering.apply(album.images, filter: filter)
        return reverseOrder ? Array(filtered.reversed()) : filtered
    }

    private var visibleImages: [MediaItem] {
        Array(filteredImages.prefix(visibleCount))
    }

    var body: some View {
        Group {
            if let album {
                content(album)
            } else {
                VStack(spacing: 12) {
                    Image(systemName: "photo")
                        .font(.system(size: 40))
                        .foregroundStyle(.secondary)
                    Text("相册不存在或已被删除")
                        .font(.headline)
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .screenBackground()
            }
        }
        .navigationTitle(album?.name ?? "相册")
        .navigationBarTitleDisplayMode(.inline)
        .onChange(of: filter) { _, _ in
            visibleCount = pageSize
        }
        .onChange(of: reverseOrder) { _, _ in
            visibleCount = pageSize
        }
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Menu {
                    Button("编辑相册", systemImage: "pencil") { showEditAlbum = true }
                    Button("添加图片 / 视频", systemImage: "plus.rectangle.on.rectangle") { showAddImage = true }
                    Button("批量导入 URL", systemImage: "list.bullet.rectangle") { showBatchImport = true }
                    Button("筛选", systemImage: "line.3.horizontal.decrease.circle") { showFilter = true }
                    Button(selectionMode ? "退出选择" : "选择媒体", systemImage: selectionMode ? "checkmark.circle" : "checkmark.circle.badge.questionmark") {
                        selectionMode.toggle()
                        if !selectionMode { selectedIds.removeAll() }
                    }
                    Button(reverseOrder ? "取消反向排序" : "反向排序", systemImage: "arrow.up.arrow.down") {
                        reverseOrder.toggle()
                    }
                    Menu("视图模式") {
                        Button("网格") {
                            app.library.updateAlbumViewSettings(albumId: albumId, mode: "grid", gridSize: effectiveGridSize)
                        }
                        Button("时间线") {
                            app.library.updateAlbumViewSettings(albumId: albumId, mode: "timeline", gridSize: effectiveGridSize)
                        }
                    }
                    Menu("网格大小") {
                        ForEach(StorageKeys.gridSizes, id: \.self) { size in
                            Button("\(size) 列\(size == effectiveGridSize ? " ✓" : "")") {
                                app.library.updateAlbumViewSettings(albumId: albumId, mode: effectiveMode, gridSize: size)
                            }
                        }
                    }
                    Divider()
                    Button(role: .destructive) {
                        showDeleteAlbumConfirm = true
                    } label: {
                        Label("删除相册", systemImage: "trash")
                    }
                } label: {
                    Image(systemName: "ellipsis.circle")
                }
                .accessibilityLabel("相册操作")
            }
        }
        .sheet(isPresented: $showFilter) {
            MediaFilterView(filter: $filter, albums: app.library.albums)
        }
        .sheet(isPresented: $showAddImage) {
            AddImageView(fixedAlbumId: albumId)
        }
        .sheet(isPresented: $showBatchImport) {
            BatchImportView(fixedAlbumId: albumId)
        }
        .sheet(isPresented: $showEditAlbum) {
            if let album {
                AlbumEditorView(album: album, defaultFolderId: album.folderId)
            }
        }
        .sheet(item: $editingImage) { image in
            EditImageView(albumId: albumId, image: image)
        }
        .sheet(isPresented: $showMove) {
            MoveImageView(sourceAlbumId: albumId, imageIds: Array(selectedIds))
        }
        .onChange(of: showMove) { _, presented in
            if !presented {
                selectedIds.removeAll()
                selectionMode = false
            }
        }
        .alert("删除所选媒体", isPresented: $showDeleteImagesConfirm) {
            Button("移入回收站", role: .destructive) {
                let count = app.library.deleteImages(albumId: albumId, imageIds: Array(selectedIds))
                if count > 0 {
                    selectedIds.removeAll()
                    selectionMode = false
                }
            }
            Button("取消", role: .cancel) {}
        } message: {
            Text("将删除 \(selectedIds.count) 项媒体，可在回收站 30 天内恢复。")
        }
        .alert("删除相册", isPresented: $showDeleteAlbumConfirm) {
            Button("移入回收站", role: .destructive) {
                app.library.deleteAlbum(id: albumId)
                dismiss()
            }
            Button("取消", role: .cancel) {}
        } message: {
            Text("相册和其中的媒体会移入回收站，30 天内可恢复。")
        }
        .fullScreenCover(isPresented: Binding(
            get: { viewerIndex != nil },
            set: { if !$0 { viewerIndex = nil } }
        )) {
            if let index = viewerIndex {
                ImageViewer(images: filteredImages, initialIndex: index)
            }
        }
    }

    @ViewBuilder
    private func content(_ album: Album) -> some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                VStack(alignment: .leading, spacing: 6) {
                    HStack(alignment: .firstTextBaseline) {
                        Text(album.name)
                            .font(.title2.weight(.bold))
                        Spacer()
                        Text("\(filteredImages.count) 项")
                            .font(.footnote)
                            .foregroundStyle(.secondary)
                    }
                    if !album.description.isEmpty {
                        Text(album.description)
                            .font(.subheadline)
                            .foregroundStyle(.secondary)
                    }
                }
                .padding(.horizontal, 4)

                if filteredImages.isEmpty {
                    VStack(spacing: 10) {
                        Image(systemName: "photo.on.rectangle")
                            .font(.system(size: 38))
                            .foregroundStyle(.secondary)
                        Text(filter.isActive ? "当前筛选条件下没有媒体" : "还没有媒体")
                            .font(.headline)
                        Text(filter.isActive ? "试试调整筛选条件。" : "点击右上角添加图片或批量导入 URL。")
                            .font(.footnote)
                            .foregroundStyle(.secondary)
                    }
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 48)
                } else if effectiveMode == "timeline" {
                    timelineContent(images: visibleImages)
                } else {
                    gridContent(images: visibleImages)
                }
                if filteredImages.count > visibleCount {
                    Button("加载更多（剩余 \(filteredImages.count - visibleCount) 项）") {
                        visibleCount += pageSize
                    }
                    .buttonStyle(GlassSecondaryButtonStyle())
                }
            }
            .padding(.horizontal, 12)
            .padding(.vertical, 12)
        }
        .screenBackground()
        .safeAreaInset(edge: .bottom) {
            if selectionMode && !selectedIds.isEmpty {
                selectionBar
            }
        }
    }

    private func timelineContent(images: [MediaItem]) -> some View {
        let grouped = Dictionary(grouping: images, by: { DateUtils.toLocalDateKey($0.dateAdded) })
            .sorted { $0.key > $1.key }
        return VStack(alignment: .leading, spacing: 16) {
            ForEach(grouped.indices, id: \.self) { index in
                let date = grouped[index].key
                let groupImages = grouped[index].value
                VStack(alignment: .leading, spacing: 8) {
                    Text(date)
                        .font(.footnote.weight(.semibold))
                        .foregroundStyle(.secondary)
                        .padding(.horizontal, 4)
                    gridContent(images: groupImages)
                }
            }
        }
    }

    private func gridContent(images: [MediaItem]) -> some View {
        let columns = Array(repeating: GridItem(.flexible(), spacing: 6), count: max(2, effectiveGridSize))
        return LazyVGrid(columns: columns, spacing: 6) {
            ForEach(images) { image in
                ZStack(alignment: .topLeading) {
                    MediaThumbnail(image: image, cornerRadius: 10)
                        .aspectRatio(1, contentMode: .fit)
                    if selectionMode && selectedIds.contains(image.id) {
                        Image(systemName: "checkmark.circle.fill")
                            .font(.title3)
                            .foregroundStyle(.white, .tint)
                            .padding(6)
                    }
                }
                .contentShape(Rectangle())
                .onTapGesture {
                    handleTap(image: image)
                }
                .onLongPressGesture {
                    selectionMode = true
                    toggleSelection(image.id)
                }
                .contextMenu {
                    Button("编辑") { editingImage = image }
                    Button("移动到相册") {
                        selectedIds = [image.id]
                        showMove = true
                    }
                    Button("复制链接") {
                        UIPasteboard.general.string = image.url
                        app.library.showToast("已复制链接")
                    }
                    Button("删除", role: .destructive) {
                        _ = app.library.deleteImages(albumId: albumId, imageIds: [image.id])
                    }
                }
            }
        }
    }

    private var selectionBar: some View {
        HStack(spacing: 10) {
            Text("已选 \(selectedIds.count) 项")
                .font(.footnote.weight(.medium))
            Spacer()
            Button("移动") { showMove = true }
                .buttonStyle(.bordered)
                .controlSize(.small)
            Button("删除", role: .destructive) { showDeleteImagesConfirm = true }
                .buttonStyle(.bordered)
                .controlSize(.small)
            Button("取消") {
                selectedIds.removeAll()
                selectionMode = false
            }
            .buttonStyle(.bordered)
            .controlSize(.small)
        }
        .padding(.horizontal, 16)
        .padding(.vertical, 10)
        .glassEffect(.regular, in: Capsule())
        .padding(.horizontal, 16)
        .padding(.bottom, 8)
    }

    private func handleTap(image: MediaItem) {
        if selectionMode {
            toggleSelection(image.id)
            return
        }
        if let actualIndex = filteredImages.firstIndex(where: { $0.id == image.id }) {
            viewerIndex = actualIndex
        }
    }

    private func toggleSelection(_ id: String) {
        if selectedIds.contains(id) {
            selectedIds.remove(id)
        } else {
            selectedIds.insert(id)
        }
    }
}

struct AddImageView: View {
    @Environment(AppState.self) private var app
    @Environment(\.dismiss) private var dismiss
    let fixedAlbumId: String?

    @State private var selectedAlbumId: String?
    @State private var url = ""
    @State private var title = ""
    @State private var description = ""
    @State private var tags: [String] = []
    @State private var spaceIds: [String] = []

    init(fixedAlbumId: String?, presetSpaceIds: [String] = []) {
        self.fixedAlbumId = fixedAlbumId
        _selectedAlbumId = State(initialValue: fixedAlbumId)
        _spaceIds = State(initialValue: presetSpaceIds)
    }

    var body: some View {
        NavigationStack {
            Form {
                Section("目标相册") {
                    if let fixedAlbumId, let album = app.library.albums.first(where: { $0.id == fixedAlbumId }) {
                        Text(album.name)
                    } else {
                        Picker("相册", selection: $selectedAlbumId) {
                            Text("请选择").tag(String?.none)
                            ForEach(app.library.albums) { album in
                                Text(album.name).tag(Optional(album.id))
                            }
                        }
                    }
                }
                Section("媒体信息") {
                    TextField("图片 / 视频 URL", text: $url)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                        .keyboardType(.URL)
                    TextField("标题", text: $title)
                    TextField("描述", text: $description)
                    TagEditorView(tags: $tags)
                }
                Section("空间") {
                    SpaceSelectionView(selected: $spaceIds)
                }
            }
            .navigationTitle("添加媒体")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("取消") { dismiss() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("添加") {
                        guard let albumId = selectedAlbumId,
                              !url.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else { return }
                        if app.library.addImage(albumId: albumId, url: url, title: title, description: description, tags: tags, spaceIds: spaceIds) {
                            dismiss()
                        }
                    }
                    .disabled(selectedAlbumId == nil || url.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                }
            }
        }
    }
}

struct BatchImportView: View {
    @Environment(AppState.self) private var app
    @Environment(\.dismiss) private var dismiss
    let fixedAlbumId: String?

    @State private var selectedAlbumId: String?
    @State private var urlsText = ""
    @State private var spaceIds: [String] = []

    init(fixedAlbumId: String?) {
        self.fixedAlbumId = fixedAlbumId
        _selectedAlbumId = State(initialValue: fixedAlbumId)
    }

    private var parsedURLs: [String] {
        urlsText.split(whereSeparator: \.isNewline)
            .map { $0.trimmingCharacters(in: .whitespacesAndNewlines) }
            .filter { $0.hasPrefix("http://") || $0.hasPrefix("https://") }
    }

    var body: some View {
        NavigationStack {
            Form {
                Section("目标相册") {
                    if let fixedAlbumId, let album = app.library.albums.first(where: { $0.id == fixedAlbumId }) {
                        Text(album.name)
                    } else {
                        Picker("相册", selection: $selectedAlbumId) {
                            Text("请选择").tag(String?.none)
                            ForEach(app.library.albums) { album in
                                Text(album.name).tag(Optional(album.id))
                            }
                        }
                    }
                }
                Section("媒体 URL（每行一个）") {
                    TextEditor(text: $urlsText)
                        .frame(minHeight: 160)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                    Text("已识别 \(parsedURLs.count) 个链接")
                        .font(.caption)
                        .foregroundStyle(.secondary)
                }
                Section("空间") {
                    SpaceSelectionView(selected: $spaceIds)
                }
            }
            .navigationTitle("批量导入")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("取消") { dismiss() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("导入") {
                        guard let albumId = selectedAlbumId else { return }
                        let count = app.library.batchAddImages(albumId: albumId, urls: parsedURLs, spaceIds: spaceIds)
                        if count > 0 { dismiss() }
                    }
                    .disabled(selectedAlbumId == nil || parsedURLs.isEmpty)
                }
            }
        }
    }
}

struct EditImageView: View {
    @Environment(AppState.self) private var app
    @Environment(\.dismiss) private var dismiss
    let albumId: String
    let image: MediaItem

    @State private var title: String
    @State private var description: String
    @State private var url: String
    @State private var tags: [String]
    @State private var spaceIds: [String]

    init(albumId: String, image: MediaItem) {
        self.albumId = albumId
        self.image = image
        _title = State(initialValue: image.title)
        _description = State(initialValue: image.description)
        _url = State(initialValue: image.url)
        _tags = State(initialValue: image.tags ?? [])
        _spaceIds = State(initialValue: image.spaceIds ?? [])
    }

    var body: some View {
        NavigationStack {
            Form {
                Section("媒体信息") {
                    TextField("图片 / 视频 URL", text: $url)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                        .keyboardType(.URL)
                    TextField("标题", text: $title)
                    TextField("描述", text: $description)
                    TagEditorView(tags: $tags)
                }
                Section("空间") {
                    SpaceSelectionView(selected: $spaceIds)
                }
            }
            .navigationTitle("编辑媒体")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("取消") { dismiss() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("保存") {
                        guard !url.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else { return }
                        if app.library.updateImage(albumId: albumId, imageId: image.id, title: title, description: description, url: url, tags: tags, spaceIds: spaceIds) {
                            dismiss()
                        }
                    }
                    .disabled(url.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                }
            }
        }
    }
}

struct MoveImageView: View {
    @Environment(AppState.self) private var app
    @Environment(\.dismiss) private var dismiss
    let sourceAlbumId: String
    let imageIds: [String]

    @State private var targetAlbumId: String?

    private var candidates: [Album] {
        app.library.albums.filter { $0.id != sourceAlbumId }
    }

    var body: some View {
        NavigationStack {
            Form {
                Section("移动到") {
                    if candidates.isEmpty {
                        Text("没有其他相册可移动")
                            .foregroundStyle(.secondary)
                    } else {
                        Picker("目标相册", selection: $targetAlbumId) {
                            Text("请选择").tag(String?.none)
                            ForEach(candidates) { album in
                                Text(album.name).tag(Optional(album.id))
                            }
                        }
                    }
                }
                Section {
                    Text("将移动 \(imageIds.count) 项媒体到所选相册。")
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                }
            }
            .navigationTitle("移动媒体")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("取消") { dismiss() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("移动") {
                        guard let targetAlbumId else { return }
                        _ = app.library.moveImages(sourceAlbumId: sourceAlbumId, targetAlbumId: targetAlbumId, imageIds: imageIds)
                        dismiss()
                    }
                    .disabled(targetAlbumId == nil || imageIds.isEmpty)
                }
            }
        }
    }
}
