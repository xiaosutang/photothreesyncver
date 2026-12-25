import SwiftUI
import AVKit
import UIKit

struct ImageViewer: View {
    @Environment(\.dismiss) private var dismiss
    @Environment(\.displayScale) private var displayScale
    @Environment(AppState.self) private var app
    let images: [MediaItem]
    @State private var currentIndex: Int
    @State private var image: UIImage?
    @State private var imageSize: CGSize = .zero
    @State private var loadedURL: String?
    @State private var scale: CGFloat = 1
    @State private var lastScale: CGFloat = 1
    @State private var rotation: Double = 0
    @State private var offset: CGSize = .zero
    @State private var swipeOffset: CGSize = .zero
    @State private var showControls = true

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

    var body: some View {
        ZStack {
            GeometryReader { geometry in
                let screenSize = geometry.size
                let activeImage: UIImage? = loadedURL == current?.url ? image : nil
                ZStack {
                    Color.black
                    if let current {
                        if isVideo {
                            VideoPlayer(player: AVPlayer(url: URL(string: current.url) ?? URL(fileURLWithPath: "")))
                                .id(current.id)
                        } else {
                            ZStack {
                                if let activeImage {
                                    Image(uiImage: activeImage)
                                        .resizable()
                                        .aspectRatio(contentMode: .fill)
                                        .frame(width: screenSize.width, height: screenSize.height)
                                        .clipped()
                                        .blur(radius: 28)
                                        .scaleEffect(1.12)
                                        .opacity(0.55)

                                    let fitScale = rotationFitScale(imageSize: imageSize, screenSize: screenSize, rotation: rotation)
                                    Image(uiImage: activeImage)
                                        .resizable()
                                        .aspectRatio(contentMode: .fit)
                                        .scaleEffect(scale * fitScale)
                                        .rotationEffect(.degrees(rotation))
                                        .offset(x: offset.width + swipeOffset.width, y: offset.height + swipeOffset.height)
                                        .contentShape(Rectangle())
                                        .gesture(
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
                                                    } else {
                                                        swipeOffset = value.translation
                                                    }
                                                }
                                                .onEnded { value in
                                                    if scale > 1 { return }
                                                    let dx = value.translation.width
                                                    let dy = value.translation.height
                                                    if abs(dx) > 50 && abs(dy) < 80 {
                                                        if dx > 0 && hasPrev {
                                                            goTo(currentIndex - 1)
                                                        } else if dx < 0 && hasNext {
                                                            goTo(currentIndex + 1)
                                                        }
                                                    }
                                                    withAnimation(.easeOut(duration: 0.2)) {
                                                        swipeOffset = .zero
                                                    }
                                                }
                                        )
                                        .onTapGesture(count: 2) {
                                            withAnimation(.easeInOut(duration: 0.2)) {
                                                scale = scale > 1 ? 1 : 2.5
                                                lastScale = scale
                                                offset = .zero
                                                swipeOffset = .zero
                                            }
                                        }
                                        .onTapGesture {
                                            showControls.toggle()
                                        }
                                } else {
                                    ProgressView()
                                        .tint(.white)
                                }
                            }
                            .frame(width: screenSize.width, height: screenSize.height)
                            .clipped()
                        }
                    }
                }
                .frame(width: screenSize.width, height: screenSize.height)
                .task(id: currentIndex) {
                    await loadCurrent(screenSize: screenSize)
                }
            }
            .ignoresSafeArea()

            if showControls {
                controlsView
            }
        }
        .statusBarHidden(true)
        .persistentSystemOverlays(.hidden)
        .onChange(of: currentIndex) { _, _ in
            resetForCurrentImage()
        }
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
                            withAnimation(.easeInOut(duration: 0.2)) {
                                rotation = (rotation + 90).truncatingRemainder(dividingBy: 360)
                                offset = .zero
                                swipeOffset = .zero
                                scale = 1
                                lastScale = 1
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

    private func resetForCurrentImage() {
        scale = 1
        lastScale = 1
        rotation = 0
        offset = .zero
        swipeOffset = .zero
        showControls = true
        guard let current, !isVideo else {
            image = nil
            imageSize = .zero
            loadedURL = nil
            return
        }
        if loadedURL != current.url {
            let fallback = ImagePipeline.shared.bestCachedImage(for: current.url)
            image = fallback
            imageSize = fallback.map { $0.size } ?? .zero
            loadedURL = fallback == nil ? nil : current.url
        }
    }

    private func loadCurrent(screenSize: CGSize) async {
        guard let current else { return }
        if isVideo {
            image = nil
            imageSize = .zero
            loadedURL = nil
            prefetchNeighbors(screenSize: screenSize)
            return
        }
        if loadedURL != current.url {
            let fallback = ImagePipeline.shared.bestCachedImage(for: current.url)
            image = fallback
            imageSize = fallback.map { $0.size } ?? .zero
            loadedURL = fallback == nil ? nil : current.url
        }
        let target = max(screenSize.width, screenSize.height) * displayScale
        if let exact = ImagePipeline.shared.cachedImage(for: current.url, maxPixelSize: target) {
            image = exact
            imageSize = exact.size
            loadedURL = current.url
            prefetchNeighbors(screenSize: screenSize)
            return
        }
        let loaded = await ImagePipeline.shared.image(for: current.url, maxPixelSize: target)
        guard !Task.isCancelled else { return }
        guard let latest = self.current, latest.id == current.id else { return }
        if let loaded {
            image = loaded
            imageSize = loaded.size
            loadedURL = current.url
        }
        prefetchNeighbors(screenSize: screenSize)
    }

    private func prefetchNeighbors(screenSize: CGSize) {
        let target = max(screenSize.width, screenSize.height) * displayScale
        for delta in [-1, 1] {
            let index = currentIndex + delta
            guard images.indices.contains(index) else { continue }
            let item = images[index]
            guard MediaFiltering.mediaType(item) != "video" else { continue }
            Task(priority: .utility) {
                _ = await ImagePipeline.shared.image(for: item.url, maxPixelSize: target)
            }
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

    private func goTo(_ index: Int) {
        guard images.indices.contains(index) else { return }
        currentIndex = index
    }
}
