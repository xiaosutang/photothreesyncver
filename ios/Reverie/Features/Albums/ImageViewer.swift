import SwiftUI
import AVKit
import UIKit

struct ImageViewer: View {
    @Environment(\.dismiss) private var dismiss
    @Environment(AppState.self) private var app
    let images: [MediaItem]
    @State private var currentIndex: Int
    @State private var scale: CGFloat = 1
    @State private var lastScale: CGFloat = 1
    @State private var rotation: Double = 0
    @State private var offset: CGSize = .zero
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
            Color.black.ignoresSafeArea()

            if let current {
                if isVideo {
                    VideoPlayer(player: AVPlayer(url: URL(string: current.url) ?? URL(fileURLWithPath: "")))
                        .ignoresSafeArea()
                        .id(current.id)
                } else {
                    RemoteImageView(url: current.url, contentMode: .fit)
                        .scaleEffect(scale)
                        .rotationEffect(.degrees(rotation))
                        .offset(offset)
                        .gesture(
                            MagnificationGesture()
                                .onChanged { value in
                                    scale = min(5, max(1, lastScale * value))
                                }
                                .onEnded { _ in
                                    lastScale = scale
                                }
                        )
                        .simultaneousGesture(
                            DragGesture()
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
                            showControls.toggle()
                        }
                }
            }

            if showControls {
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
                                    rotation = (rotation + 90).truncatingRemainder(dividingBy: 360)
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
        }
        .statusBarHidden(true)
        .onChange(of: currentIndex) { _, _ in
            scale = 1
            lastScale = 1
            rotation = 0
            offset = .zero
            showControls = true
        }
    }

    private func goTo(_ index: Int) {
        guard images.indices.contains(index) else { return }
        currentIndex = index
    }
}
