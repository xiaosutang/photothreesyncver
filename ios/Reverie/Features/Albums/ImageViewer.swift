import SwiftUI
import AVKit
import UIKit

struct ImageViewer: View {
    @Environment(\.dismiss) private var dismiss
    @Environment(\.displayScale) private var displayScale
    @Environment(AppState.self) private var app
    let images: [MediaItem]
    @State private var currentIndex: Int
    @State private var showControls = true
    @State private var rotation: Double = 0
    @State private var isZoomed = false

    init(images: [MediaItem], initialIndex: Int) {
        self.images = images
        let clamped = images.isEmpty ? 0 : min(max(0, initialIndex), images.count - 1)
        _currentIndex = State(initialValue: clamped)
    }

    private var current: MediaItem? {
        images.indices.contains(currentIndex) ? images[currentIndex] : nil
    }

    private var isVideo: Bool {
        guard let current else { return false }
        return MediaFiltering.mediaType(current) == "video"
    }

    private var hasPrev: Bool {
        currentIndex > 0
    }

    private var hasNext: Bool {
        currentIndex >= 0 && currentIndex < images.count - 1
    }

    private var scrollPositionBinding: Binding<Int?> {
        Binding(
            get: { currentIndex },
            set: { newValue in
                if let newValue, images.indices.contains(newValue), newValue != currentIndex {
                    currentIndex = newValue
                }
            }
        )
    }

    var body: some View {
        ZStack {
            Color.black.ignoresSafeArea()

            GeometryReader { geometry in
                let screenSize = geometry.size
                ScrollView(.horizontal, showsIndicators: false) {
                    LazyHStack(spacing: 0) {
                        ForEach(images.indices, id: \.self) { index in
                            ViewerPage(
                                item: images[index],
                                screenSize: screenSize,
                                isCurrent: index == currentIndex,
                                rotation: index == currentIndex ? rotation : 0,
                                isZoomed: $isZoomed,
                                onToggleControls: { showControls.toggle() }
                            )
                            .frame(width: screenSize.width, height: screenSize.height)
                            .id(index)
                        }
                    }
                    .scrollTargetLayout()
                }
                .scrollTargetBehavior(.paging)
                .scrollPosition(id: scrollPositionBinding)
                .scrollIndicators(.hidden)
                .scrollDisabled(isZoomed)
                .ignoresSafeArea()
                .task(id: currentIndex) {
                    prefetchAround(currentIndex, screenSize: screenSize)
                }
                .onChange(of: currentIndex) { _, _ in
                    rotation = 0
                    isZoomed = false
                }
            }
            .ignoresSafeArea()

            if showControls {
                controlsView
            }
        }
        .statusBarHidden(true)
        .persistentSystemOverlays(.hidden)
    }

    private var controlsView: some View {
        VStack {
            HStack(spacing: 12) {
                Button {
                    dismiss()
                } label: {
                    Image(systemName: "xmark")
                        .font(.headline)
                        .foregroundStyle(.white)
                        .padding(10)
                        .glassEffect(.regular, in: Circle())
                }
                Spacer()
                if !images.isEmpty {
                    Text("\(currentIndex + 1) / \(images.count)")
                        .font(.footnote.weight(.medium))
                        .foregroundStyle(.white)
                        .padding(.horizontal, 12)
                        .padding(.vertical, 6)
                        .glassEffect(.regular, in: Capsule())
                }
                Spacer()
                if let current {
                    Button {
                        UIPasteboard.general.string = current.url
                        app.library.showToast("已复制链接")
                    } label: {
                        Image(systemName: "doc.on.doc")
                            .font(.subheadline)
                            .foregroundStyle(.white)
                            .padding(10)
                            .glassEffect(.regular, in: Circle())
                    }
                    if !isVideo {
                        Button {
                            isZoomed = false
                            withAnimation(.easeInOut(duration: 0.2)) {
                                rotation = (rotation + 90).truncatingRemainder(dividingBy: 360)
                            }
                        } label: {
                            Image(systemName: "rotate.right")
                                .font(.subheadline)
                                .foregroundStyle(.white)
                                .padding(10)
                                .glassEffect(.regular, in: Circle())
                        }
                    }
                }
            }
            .padding(.horizontal, 16)
            .padding(.top, 8)

            Spacer()

            if let current {
                if !current.title.isEmpty || !current.description.isEmpty {
                    VStack(spacing: 4) {
                        if !current.title.isEmpty {
                            Text(current.title)
                                .font(.headline)
                                .foregroundStyle(.white)
                        }
                        if !current.description.isEmpty {
                            Text(current.description)
                                .font(.footnote)
                                .foregroundStyle(.white.opacity(0.75))
                        }
                    }
                    .multilineTextAlignment(.center)
                    .padding(.horizontal, 20)
                }
            }

            if images.count > 1 {
                HStack {
                    Button {
                        if hasPrev { goTo(currentIndex - 1) }
                    } label: {
                        Image(systemName: "chevron.left")
                            .font(.title3.weight(.semibold))
                            .foregroundStyle(.white)
                            .padding(14)
                            .glassEffect(.regular, in: Circle())
                    }
                    .disabled(!hasPrev)
                    .opacity(hasPrev ? 1 : 0.35)
                    Spacer()
                    Button {
                        if hasNext { goTo(currentIndex + 1) }
                    } label: {
                        Image(systemName: "chevron.right")
                            .font(.title3.weight(.semibold))
                            .foregroundStyle(.white)
                            .padding(14)
                            .glassEffect(.regular, in: Circle())
                    }
                    .disabled(!hasNext)
                    .opacity(hasNext ? 1 : 0.35)
                }
                .padding(.horizontal, 24)
                .padding(.bottom, 20)
            }
        }
    }

    private func prefetchAround(_ index: Int, screenSize: CGSize) {
        let target = max(screenSize.width, screenSize.height) * displayScale
        for delta in [-1, 1] {
            let neighbor = index + delta
            guard images.indices.contains(neighbor) else { continue }
            let item = images[neighbor]
            guard MediaFiltering.mediaType(item) != "video" else { continue }
            Task(priority: .utility) {
                _ = await ImagePipeline.shared.image(for: item.url, maxPixelSize: target)
            }
        }
    }

    private func goTo(_ index: Int) {
        guard images.indices.contains(index) else { return }
        isZoomed = false
        withAnimation(.easeInOut(duration: 0.25)) {
            currentIndex = index
        }
    }
}

private struct ViewerPage: View {
    let item: MediaItem
    let screenSize: CGSize
    let isCurrent: Bool
    let rotation: Double
    @Binding var isZoomed: Bool
    let onToggleControls: () -> Void

    @Environment(\.displayScale) private var displayScale
    @State private var image: UIImage?
    @State private var imageSize: CGSize = .zero
    @State private var scale: CGFloat = 1
    @State private var lastScale: CGFloat = 1
    @State private var offset: CGSize = .zero

    private var isVideo: Bool {
        MediaFiltering.mediaType(item) == "video"
    }

    var body: some View {
        ZStack {
            if isVideo {
                VideoPlayer(player: AVPlayer(url: URL(string: item.url) ?? URL(fileURLWithPath: "")))
                    .id(item.id)
            } else if let image {
                Image(uiImage: image)
                    .resizable()
                    .aspectRatio(contentMode: .fill)
                    .frame(width: screenSize.width, height: screenSize.height)
                    .clipped()
                    .blur(radius: 28)
                    .scaleEffect(1.12)
                    .opacity(0.55)

                let fitScale = rotationFitScale(imageSize: imageSize, screenSize: screenSize, rotation: rotation)
                Image(uiImage: image)
                    .resizable()
                    .aspectRatio(contentMode: .fit)
                    .scaleEffect(scale * fitScale)
                    .rotationEffect(.degrees(rotation))
                    .offset(offset)
                    .contentShape(Rectangle())
                    .simultaneousGesture(
                        MagnificationGesture()
                            .onChanged { value in
                                scale = min(5, max(1, lastScale * value))
                            }
                            .onEnded { _ in
                                if scale <= 1 {
                                    scale = 1
                                    lastScale = 1
                                    offset = .zero
                                } else {
                                    lastScale = scale
                                }
                            }
                    )
                    .simultaneousGesture(
                        DragGesture(minimumDistance: 10)
                            .onChanged { value in
                                if scale > 1 {
                                    offset = value.translation
                                }
                            }
                            .onEnded { _ in
                                if scale <= 1 { offset = .zero }
                            }
                    )
                    .onTapGesture(count: 2) {
                        withAnimation(.easeInOut(duration: 0.2)) {
                            scale = scale > 1 ? 1 : 2.5
                            lastScale = scale
                            offset = .zero
                        }
                    }
                    .onTapGesture {
                        onToggleControls()
                    }
            } else {
                ProgressView()
                    .tint(.white)
            }
        }
        .frame(width: screenSize.width, height: screenSize.height)
        .clipped()
        .task(id: item.id) {
            await load()
        }
        .onChange(of: scale) { _, newScale in
            if isCurrent {
                isZoomed = newScale > 1
            }
        }
        .onChange(of: isCurrent) { _, current in
            if current {
                isZoomed = scale > 1
            } else if scale != 1 || offset != .zero {
                scale = 1
                lastScale = 1
                offset = .zero
            }
        }
        .onChange(of: rotation) { _, _ in
            if isCurrent {
                scale = 1
                lastScale = 1
                offset = .zero
            }
        }
    }

    private func load() async {
        guard !isVideo else {
            image = nil
            imageSize = .zero
            return
        }
        let target = max(screenSize.width, screenSize.height) * displayScale
        if let fallback = ImagePipeline.shared.bestCachedImage(for: item.url) {
            image = fallback
            imageSize = fallback.size
        }
        if let exact = ImagePipeline.shared.cachedImage(for: item.url, maxPixelSize: target) {
            image = exact
            imageSize = exact.size
            return
        }
        let loaded = await ImagePipeline.shared.image(for: item.url, maxPixelSize: target)
        guard !Task.isCancelled else { return }
        if let loaded {
            image = loaded
            imageSize = loaded.size
        }
    }

    private func rotationFitScale(imageSize: CGSize, screenSize: CGSize, rotation: Double) -> CGFloat {
        guard imageSize.width > 0, imageSize.height > 0, screenSize.width > 0, screenSize.height > 0 else {
            return 1
        }
        let normalized = ((Int(rotation.rounded()) % 360) + 360) % 360
        if normalized % 180 == 0 { return 1 }
        let imgRatio = imageSize.width / imageSize.height
        let screenRatio = screenSize.width / screenSize.height
        let renderedWidth: CGFloat
        let renderedHeight: CGFloat
        if imgRatio > screenRatio {
            renderedWidth = screenSize.width
            renderedHeight = screenSize.width / imgRatio
        } else {
            renderedHeight = screenSize.height
            renderedWidth = screenSize.height * imgRatio
        }
        guard renderedWidth > 0, renderedHeight > 0 else { return 1 }
        let scaleX = screenSize.width / renderedHeight
        let scaleY = screenSize.height / renderedWidth
        return min(scaleX, scaleY)
    }
}
