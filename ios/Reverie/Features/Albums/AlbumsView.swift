import SwiftUI

struct AlbumsView: View {
    @Environment(AppState.self) private var app
    @State private var searchText = ""
    @State private var filter = MediaFilterState.default
    @State private var showFilter = false
    @State private var selectedFolderId: String?
    @State private var showAddAlbum = false
    @State private var editingAlbum: Album?
    @State private var showAddFolder = false
    @State private var editingFolder: FolderItem?
    @State private var showReorder = false
    @State private var albumToDelete: Album?
    @State private var folderToDelete: FolderItem?

    private var visibleAlbums: [Album] {
        var list = app.library.albums
        if let selectedFolderId {
            list = list.filter { $0.folderId == selectedFolderId }
        }
        if !searchText.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            let query = searchText.lowercased()
            list = list.filter { album in
                album.name.lowercased().contains(query)
                    || album.description.lowercased().contains(query)
                    || album.images.contains { image in
                        image.title.lowercased().contains(query)
                            || image.description.lowercased().contains(query)
                            || image.url.lowercased().contains(query)
                            || (image.tags ?? []).contains { $0.lowercased().contains(query) }
                    }
            }
        }
        if filter.isActive {
            list = list.filter { MediaFiltering.albumMatches($0, filter: filter) }
        }
        return list
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    if !app.library.folders.isEmpty {
                        folderStrip
                    }
                    if visibleAlbums.isEmpty {
                        emptyState
                    } else {
                        LazyVGrid(columns: [GridItem(.flexible(), spacing: 14), GridItem(.flexible(), spacing: 14)], spacing: 16) {
                            ForEach(visibleAlbums) { album in
                                NavigationLink {
                                    AlbumDetailView(albumId: album.id)
                                } label: {
                                    AlbumCard(album: album, shape: app.library.albumShape)
                                }
                                .buttonStyle(.plain)
                                .contextMenu {
                                    Button("编辑相册") { editingAlbum = album }
                                    Button("用第一张图片作封面") {
                                        if let first = album.images.first {
                                            app.library.updateAlbumCover(id: album.id, coverUrl: first.url)
                                            app.library.showToast("已更新相册封面")
                                        }
                                    }
                                    Button("删除相册", role: .destructive) { albumToDelete = album }
                                }
                            }
                        }
                    }
                }
                .padding(.horizontal, 16)
                .padding(.vertical, 12)
            }
            .navigationTitle("相册")
            .searchable(text: $searchText, prompt: "搜索相册或媒体")
            .screenBackground()
            .toolbar {
                ToolbarItem(placement: .topBarLeading) {
                    Button {
                        showFilter = true
                    } label: {
                        Image(systemName: filter.isActive ? "line.3.horizontal.decrease.circle.fill" : "line.3.horizontal.decrease.circle")
                    }
                    .accessibilityLabel("筛选")
                }
                ToolbarItem(placement: .topBarTrailing) {
                    Menu {
                        Button("新建相册", systemImage: "rectangle.stack.badge.plus") { showAddAlbum = true }
                        Button("新建文件夹", systemImage: "folder.badge.plus") { showAddFolder = true }
                        Button("排序相册", systemImage: "arrow.up.arrow.down") { showReorder = true }
                    } label: {
                        Image(systemName: "plus")
                    }
                    .accessibilityLabel("新建")
                }
            }
            .sheet(isPresented: $showFilter) {
                MediaFilterView(filter: $filter, albums: app.library.albums)
            }
            .sheet(isPresented: $showAddAlbum) {
                AlbumEditorView(album: nil, defaultFolderId: selectedFolderId)
            }
            .sheet(item: $editingAlbum) { album in
                AlbumEditorView(album: album, defaultFolderId: album.folderId)
            }
            .sheet(isPresented: $showAddFolder) {
                FolderEditorView(folder: nil)
            }
            .sheet(item: $editingFolder) { folder in
                FolderEditorView(folder: folder)
            }
            .sheet(isPresented: $showReorder) {
                AlbumReorderView()
            }
            .alert("删除相册", isPresented: Binding(get: { albumToDelete != nil }, set: { if !$0 { albumToDelete = nil } })) {
                Button("移入回收站", role: .destructive) {
                    if let album = albumToDelete {
                        app.library.deleteAlbum(id: album.id)
                    }
                    albumToDelete = nil
                }
                Button("取消", role: .cancel) { albumToDelete = nil }
            } message: {
                Text("相册和其中的媒体会移入回收站，30 天内可恢复。")
            }
            .alert("删除文件夹", isPresented: Binding(get: { folderToDelete != nil }, set: { if !$0 { folderToDelete = nil } })) {
                Button("删除", role: .destructive) {
                    if let folder = folderToDelete {
                        app.library.deleteFolder(id: folder.id)
                    }
                    folderToDelete = nil
                }
                Button("取消", role: .cancel) { folderToDelete = nil }
            } message: {
                Text("文件夹内的相册会移至根目录，相册本身不会被删除。")
            }
        }
    }

    private var folderStrip: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) {
                Button {
                    selectedFolderId = nil
                } label: {
                    ChipView(text: "全部", selected: selectedFolderId == nil)
                }
                .buttonStyle(.plain)
                ForEach(app.library.folders) { folder in
                    Button {
                        selectedFolderId = folder.id
                    } label: {
                        ChipView(text: folder.name, selected: selectedFolderId == folder.id)
                    }
                    .buttonStyle(.plain)
                    .contextMenu {
                        Button("编辑文件夹") { editingFolder = folder }
                        Button("删除文件夹", role: .destructive) { folderToDelete = folder }
                    }
                }
            }
            .padding(.vertical, 2)
        }
    }

    private var emptyState: some View {
        VStack(spacing: 10) {
            Image(systemName: "photo.on.rectangle.angled")
                .font(.system(size: 40))
                .foregroundStyle(.secondary)
            Text(app.library.albums.isEmpty ? "还没有相册" : "没有符合条件的相册")
                .font(.headline)
            Text(app.library.albums.isEmpty ? "点击右上角新建相册，开始珍藏每一刻。" : "试试清除搜索或筛选条件。")
                .font(.footnote)
                .foregroundStyle(.secondary)
                .multilineTextAlignment(.center)
            if app.library.albums.isEmpty {
                Button("新建相册") { showAddAlbum = true }
                    .buttonStyle(GlassPrimaryButtonStyle())
                    .padding(.top, 8)
            }
        }
        .padding(32)
        .frame(maxWidth: .infinity)
    }
}

struct AlbumCard: View {
    let album: Album
    let shape: AlbumShape

    private var coverURL: String? {
        if let coverUrl = album.coverUrl, !coverUrl.isEmpty { return coverUrl }
        return album.images.first?.url
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            ZStack {
                if let coverURL {
                    RemoteImageView(url: coverURL, contentMode: .fill)
                        .blur(radius: 16)
                        .scaleEffect(1.15)
                        .opacity(0.55)
                    RemoteImageView(url: coverURL, contentMode: .fit)
                } else {
                    Color.gray.opacity(0.12)
                    Image(systemName: "photo")
                        .font(.title2)
                        .foregroundStyle(.secondary)
                }
            }
            .frame(maxWidth: .infinity)
            .aspectRatio(shape == .square ? 1 : 4.0 / 3.0, contentMode: .fit)
            .clipped()
            .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))

            Text(album.name)
                .font(.subheadline.weight(.semibold))
                .lineLimit(1)
            Text("\(album.images.count) 项")
                .font(.caption)
                .foregroundStyle(.secondary)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(10)
        .glassCard(cornerRadius: 20)
    }
}

struct AlbumEditorView: View {
    @Environment(AppState.self) private var app
    @Environment(\.dismiss) private var dismiss
    let album: Album?
    @State private var name: String
    @State private var description: String
    @State private var coverUrl: String
    @State private var folderId: String?

    init(album: Album?, defaultFolderId: String?) {
        self.album = album
        _name = State(initialValue: album?.name ?? "")
        _description = State(initialValue: album?.description ?? "")
        _coverUrl = State(initialValue: album?.coverUrl ?? "")
        _folderId = State(initialValue: album?.folderId ?? defaultFolderId)
    }

    var body: some View {
        NavigationStack {
            Form {
                Section("相册信息") {
                    TextField("相册名称", text: $name)
                    TextField("描述", text: $description)
                    TextField("封面图片 URL（可选）", text: $coverUrl)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                }
                Section("所属文件夹") {
                    Picker("文件夹", selection: $folderId) {
                        Text("无").tag(String?.none)
                        ForEach(app.library.folders) { folder in
                            Text(folder.name).tag(Optional(folder.id))
                        }
                    }
                }
            }
            .navigationTitle(album == nil ? "新建相册" : "编辑相册")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("取消") { dismiss() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("保存") {
                        let trimmed = name.trimmingCharacters(in: .whitespacesAndNewlines)
                        guard !trimmed.isEmpty else { return }
                        if let album {
                            app.library.updateAlbum(id: album.id, name: trimmed, description: description, coverUrl: coverUrl, folderId: folderId)
                        } else {
                            app.library.addAlbum(name: trimmed, description: description, coverUrl: coverUrl, folderId: folderId)
                        }
                        dismiss()
                    }
                    .disabled(name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                }
            }
        }
    }
}

struct FolderEditorView: View {
    @Environment(AppState.self) private var app
    @Environment(\.dismiss) private var dismiss
    let folder: FolderItem?
    @State private var name: String
    @State private var description: String
    @State private var coverUrl: String

    init(folder: FolderItem?) {
        self.folder = folder
        _name = State(initialValue: folder?.name ?? "")
        _description = State(initialValue: folder?.description ?? "")
        _coverUrl = State(initialValue: folder?.coverUrl ?? "")
    }

    var body: some View {
        NavigationStack {
            Form {
                Section("文件夹信息") {
                    TextField("文件夹名称", text: $name)
                    TextField("描述", text: $description)
                    TextField("封面图片 URL（可选）", text: $coverUrl)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                }
            }
            .navigationTitle(folder == nil ? "新建文件夹" : "编辑文件夹")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("取消") { dismiss() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("保存") {
                        let trimmed = name.trimmingCharacters(in: .whitespacesAndNewlines)
                        guard !trimmed.isEmpty else { return }
                        if let folder {
                            app.library.updateFolder(id: folder.id, name: trimmed, description: description, coverUrl: coverUrl)
                        } else {
                            app.library.addFolder(name: trimmed, description: description, coverUrl: coverUrl)
                        }
                        dismiss()
                    }
                    .disabled(name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                }
            }
        }
    }
}

struct AlbumReorderView: View {
    @Environment(AppState.self) private var app
    @Environment(\.dismiss) private var dismiss
    @State private var working: [Album] = []

    var body: some View {
        NavigationStack {
            List {
                ForEach(working) { album in
                    Text(album.name)
                }
                .onMove { source, destination in
                    working.move(fromOffsets: source, toOffset: destination)
                }
            }
            .environment(\.editMode, .constant(.active))
            .navigationTitle("排序相册")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("取消") { dismiss() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("保存") {
                        app.library.reorderAlbums(working)
                        dismiss()
                    }
                }
            }
            .onAppear {
                working = app.library.albums
            }
        }
    }
}

struct MediaFilterView: View {
    @Environment(\.dismiss) private var dismiss
    @Binding var filter: MediaFilterState
    let albums: [Album]
    @State private var pickerTarget: String?
    @State private var pickerDate = Date()

    private var allTags: [String] {
        MediaFiltering.allTags(albums)
    }

    var body: some View {
        NavigationStack {
            Form {
                Section("媒体类型") {
                    Picker("类型", selection: $filter.type) {
                        ForEach(MediaFilterType.allCases, id: \.self) { type in
                            Text(type.label).tag(type)
                        }
                    }
                    .pickerStyle(.segmented)
                }
                Section("日期") {
                    Picker("日期模式", selection: $filter.dateMode) {
                        Text("范围").tag("range")
                        Text("单日").tag("single")
                    }
                    .pickerStyle(.segmented)
                    if filter.dateMode == "single" {
                        dateRow(title: "选择日期", value: filter.dateSingle, target: "single")
                    } else {
                        dateRow(title: "开始日期", value: filter.dateStart, target: "start")
                        dateRow(title: "结束日期", value: filter.dateEnd, target: "end")
                    }
                }
                Section("标签（需同时包含）") {
                    if allTags.isEmpty {
                        Text("暂无标签")
                            .foregroundStyle(.secondary)
                    } else {
                        LazyVGrid(columns: [GridItem(.adaptive(minimum: 72), spacing: 8)], alignment: .leading, spacing: 8) {
                            ForEach(allTags, id: \.self) { tag in
                                Button {
                                    toggleTag(tag)
                                } label: {
                                    ChipView(text: tag, selected: filter.effectiveTags.contains { $0.caseInsensitiveCompare(tag) == .orderedSame })
                                }
                                .buttonStyle(.plain)
                            }
                        }
                    }
                }
                Section {
                    Button("清除全部筛选") {
                        filter = .default
                    }
                }
            }
            .navigationTitle("筛选")
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("完成") {
                        filter.dateSingle = DateUtils.parseDateInput(filter.dateSingle) ?? filter.dateSingle
                        filter.dateStart = DateUtils.parseDateInput(filter.dateStart) ?? filter.dateStart
                        filter.dateEnd = DateUtils.parseDateInput(filter.dateEnd) ?? filter.dateEnd
                        dismiss()
                    }
                }
            }
            .sheet(isPresented: Binding(
                get: { pickerTarget != nil },
                set: { if !$0 { pickerTarget = nil } }
            )) {
                NavigationStack {
                    DatePicker("选择日期", selection: $pickerDate, displayedComponents: .date)
                        .datePickerStyle(.graphical)
                        .padding()
                        .navigationTitle("选择日期")
                        .toolbar {
                            ToolbarItem(placement: .cancellationAction) {
                                Button("清除") {
                                    setDate("")
                                    pickerTarget = nil
                                }
                            }
                            ToolbarItem(placement: .confirmationAction) {
                                Button("完成") {
                                    setDate(DateUtils.toLocalDateKey(pickerDate))
                                    pickerTarget = nil
                                }
                            }
                        }
                }
                .presentationDetents([.medium, .large])
            }
        }
    }

    private func dateRow(title: String, value: String, target: String) -> some View {
        Button {
            pickerDate = DateUtils.parseISO(value) ?? Date()
            pickerTarget = target
        } label: {
            HStack {
                Text(title)
                    .foregroundStyle(.primary)
                Spacer()
                Text(value.isEmpty ? "未选择" : value)
                    .foregroundStyle(.secondary)
                Image(systemName: "calendar")
                    .foregroundStyle(.secondary)
            }
        }
    }

    private func setDate(_ value: String) {
        switch pickerTarget {
        case "start": filter.dateStart = value
        case "end": filter.dateEnd = value
        case "single": filter.dateSingle = value
        default: break
        }
    }

    private func toggleTag(_ tag: String) {
        if let index = filter.effectiveTags.firstIndex(where: { $0.caseInsensitiveCompare(tag) == .orderedSame }) {
            var tags = filter.effectiveTags
            tags.remove(at: index)
            filter.selectedTags = tags
        } else {
            filter.selectedTags = filter.effectiveTags + [tag]
        }
        filter.selectedTag = nil
    }
}
