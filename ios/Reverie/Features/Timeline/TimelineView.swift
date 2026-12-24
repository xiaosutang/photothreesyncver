import SwiftUI

struct TimelineView: View {
    @Environment(AppState.self) private var app
    @State private var gridSize: Int?
    @State private var filter = MediaFilterState.default
    @State private var showFilter = false
    @State private var viewerImages: [MediaItem] = []
    @State private var viewerIndex: Int?

    private var effectiveGridSize: Int {
        gridSize ?? app.library.gridSize
    }

    private var filtered: [MediaItem] {
        let all = app.library.allImages.map(\.image)
        return MediaFiltering.apply(all, filter: filter).sorted { $0.dateAdded > $1.dateAdded }
    }

    private var grouped: [(key: String, images: [MediaItem])] {
        Dictionary(grouping: filtered, by: { DateUtils.toLocalDateKey($0.dateAdded) })
            .map { (key: $0.key, images: $0.value.sorted { $0.dateAdded > $1.dateAdded }) }
            .sorted { $0.key > $1.key }
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                if filtered.isEmpty {
                    VStack(spacing: 10) {
                        Image(systemName: "clock.arrow.circlepath")
                            .font(.system(size: 40))
                            .foregroundStyle(.secondary)
                        Text(filter.isActive ? "当前筛选条件下没有媒体" : "时间线还是空的")
                            .font(.headline)
                        Text("添加媒体后会按日期自动归类到这里。")
                            .font(.footnote)
                            .foregroundStyle(.secondary)
                    }
                    .padding(.top, 120)
                } else {
                    LazyVStack(alignment: .leading, spacing: 16) {
                        ForEach(grouped.indices, id: \.self) { index in
                            let group = grouped[index]
                            VStack(alignment: .leading, spacing: 8) {
                                HStack {
                                    Text(group.key)
                                        .font(.footnote.weight(.semibold))
                                        .foregroundStyle(.secondary)
                                    Spacer()
                                    Text("\(group.images.count) 项")
                                        .font(.caption)
                                        .foregroundStyle(.tertiary)
                                }
                                .padding(.horizontal, 4)
                                let columns = Array(repeating: GridItem(.flexible(), spacing: 6), count: max(2, effectiveGridSize))
                                LazyVGrid(columns: columns, spacing: 6) {
                                    ForEach(group.images) { image in
                                        MediaThumbnail(image: image, cornerRadius: 10)
                                            .aspectRatio(1, contentMode: .fit)
                                            .contentShape(Rectangle())
                                            .onTapGesture {
                                                let ordered = filtered
                                                viewerImages = ordered
                                                viewerIndex = ordered.firstIndex(where: { $0.id == image.id })
                                            }
                                    }
                                }
                            }
                        }
                    }
                    .padding(.horizontal, 12)
                    .padding(.vertical, 12)
                }
            }
            .navigationTitle("时间线")
            .screenBackground()
            .toolbar {
                ToolbarItem(placement: .topBarLeading) {
                    Button {
                        showFilter = true
                    } label: {
                        Image(systemName: filter.isActive ? "line.3.horizontal.decrease.circle.fill" : "line.3.horizontal.decrease.circle")
                    }
                }
                ToolbarItem(placement: .topBarTrailing) {
                    Menu {
                        ForEach(StorageKeys.gridSizes, id: \.self) { size in
                            Button("\(size) 列\(size == effectiveGridSize ? " ✓" : "")") {
                                gridSize = size
                            }
                        }
                    } label: {
                        Image(systemName: "square.grid.3x3")
                    }
                }
            }
            .sheet(isPresented: $showFilter) {
                MediaFilterView(filter: $filter, albums: app.library.albums)
            }
            .fullScreenCover(isPresented: Binding(
                get: { viewerIndex != nil },
                set: { if !$0 { viewerIndex = nil } }
            )) {
                if let index = viewerIndex {
                    ImageViewer(images: viewerImages, initialIndex: index)
                }
            }
        }
    }
}
