import SwiftUI

struct SplashIntroView: View {
    @Environment(AppState.self) private var app
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    let onFinish: () -> Void

    @State private var finished = false

    private var imageURLs: [String] {
        let libraryImages = app.library.allImages.map(\.image.url).filter { !$0.isEmpty }
        if !libraryImages.isEmpty {
            return Array(libraryImages.shuffled().prefix(60))
        }
        return (0..<60).map { index in
            "https://picsum.photos/seed/reverie-splash-\(index)/600/900"
        }
    }

    var body: some View {
        GeometryReader { geometry in
            ZStack {
                Color.black
                if reduceMotion {
                    staticGrid(size: geometry.size)
                } else {
                    movingGrid(size: geometry.size)
                }
                LinearGradient(
                    colors: [.black.opacity(0.55), .clear, .black.opacity(0.65)],
                    startPoint: .top,
                    endPoint: .bottom
                )
                VStack(spacing: 10) {
                    Text("时光集")
                        .font(.system(size: 46, weight: .bold, design: .serif))
                        .foregroundStyle(.white)
                    Text("Reverie")
                        .font(.system(size: 18, weight: .medium, design: .serif))
                        .foregroundStyle(.white.opacity(0.8))
                    Text("点击任意位置跳过")
                        .font(.caption)
                        .foregroundStyle(.white.opacity(0.55))
                        .padding(.top, 8)
                }
            }
            .ignoresSafeArea()
            .contentShape(Rectangle())
            .onTapGesture { finish() }
        }
        .task {
            let duration = max(1, min(120, app.library.introDuration))
            try? await Task.sleep(for: .seconds(Double(duration)))
            await MainActor.run {
                finish()
            }
        }
    }

    private func finish() {
        guard !finished else { return }
        finished = true
        onFinish()
    }

    private func staticGrid(size: CGSize) -> some View {
        let rowHeight = max(70, size.height / 6)
        return VStack(spacing: 6) {
            ForEach(0..<6, id: \.self) { row in
                HStack(spacing: 6) {
                    ForEach(0..<4, id: \.self) { column in
                        let url = imageURLs[(row * 4 + column) % max(1, imageURLs.count)]
                        SplashCell(url: url)
                            .frame(width: size.width / 3.2, height: rowHeight)
                    }
                }
            }
        }
    }

    private func movingGrid(size: CGSize) -> some View {
        let rowHeight = max(70, size.height / 6)
        let cellWidth = max(96, size.width / 3.2)
        return VStack(spacing: 6) {
            ForEach(0..<6, id: \.self) { row in
                SwiftUI.TimelineView(.animation) { context in
                    let time = context.date.timeIntervalSinceReferenceDate
                    let speed = 18.0 + Double(row % 3) * 8.0
                    let rowWidth = Double(cellWidth + 6) * 8
                    let rawOffset = (time * speed).truncatingRemainder(dividingBy: rowWidth)
                    let offset = row % 2 == 0 ? rawOffset : rowWidth - rawOffset
                    HStack(spacing: 6) {
                        ForEach(0..<8, id: \.self) { index in
                            let url = imageURLs[(row * 8 + index) % max(1, imageURLs.count)]
                            SplashCell(url: url)
                                .frame(width: cellWidth, height: rowHeight)
                        }
                    }
                    .offset(x: -CGFloat(offset))
                }
                .frame(height: rowHeight)
                .clipped()
            }
        }
    }
}

private struct SplashCell: View {
    let url: String

    var body: some View {
        AsyncImage(url: URL(string: url)) { phase in
            switch phase {
            case .success(let image):
                image
                    .resizable()
                    .aspectRatio(contentMode: .fill)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .clipped()
            default:
                ZStack {
                    Color.white.opacity(0.06)
                    Image(systemName: "sparkles")
                        .font(.title3)
                        .foregroundStyle(.white.opacity(0.65))
                }
            }
        }
        .clipShape(RoundedRectangle(cornerRadius: 8, style: .continuous))
    }
}
