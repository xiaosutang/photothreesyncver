import SwiftUI

struct SplashIntroView: View {
    @Environment(AppState.self) private var app
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    let onFinish: () -> Void

    @State private var finished = false
    @State private var imageURLs: [String] = []

    private let rowCount = 6
    private let rowSpacing: CGFloat = 6
    private let cellSpacing: CGFloat = 6

    var body: some View {
        GeometryReader { geometry in
            let size = geometry.size
            ZStack {
                Color.black
                if reduceMotion {
                    staticGrid(size: size)
                } else {
                    movingGrid(size: size)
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
            .frame(width: size.width, height: size.height)
            .contentShape(Rectangle())
            .onTapGesture { finish() }
        }
        .ignoresSafeArea()
        .onAppear {
            prepareImageURLsIfNeeded()
        }
        .task {
            prepareImageURLsIfNeeded()
            let duration = max(1, min(120, app.library.introDuration))
            try? await Task.sleep(for: .seconds(Double(duration)))
            await MainActor.run {
                finish()
            }
        }
    }

    private func prepareImageURLsIfNeeded() {
        guard imageURLs.isEmpty else { return }
        let libraryImages = app.library.allImages.map(\.image.url).filter { !$0.isEmpty }
        if !libraryImages.isEmpty {
            imageURLs = Array(libraryImages.shuffled().prefix(60))
        } else {
            imageURLs = (0..<60).map { index in
                "https://picsum.photos/seed/reverie-splash-\(index)/400/600"
            }
        }
    }

    private func finish() {
        guard !finished else { return }
        finished = true
        onFinish()
    }

    private func rowHeight(for size: CGSize) -> CGFloat {
        let available = max(0, size.height - rowSpacing * CGFloat(rowCount - 1))
        return max(1, available / CGFloat(rowCount))
    }

    private func cellWidth(for size: CGSize) -> CGFloat {
        max(96, size.width / 3.2)
    }

    private func cellCount(for size: CGSize, cellWidth: CGFloat) -> Int {
        let period = cellWidth + cellSpacing
        return Int(ceil(size.width / period)) + 2
    }

    private func url(at index: Int, urls: [String]) -> String {
        guard !urls.isEmpty else { return "" }
        return urls[index % urls.count]
    }

    private func staticGrid(size: CGSize) -> some View {
        let height = rowHeight(for: size)
        let width = cellWidth(for: size)
        let count = cellCount(for: size, cellWidth: width)
        let urls = imageURLs
        return VStack(spacing: rowSpacing) {
            ForEach(0..<rowCount, id: \.self) { row in
                HStack(spacing: cellSpacing) {
                    ForEach(0..<count, id: \.self) { column in
                        SplashCell(url: url(at: row * 8 + column, urls: urls))
                            .frame(width: width, height: height)
                    }
                }
                .frame(width: size.width, height: height, alignment: .leading)
                .clipped()
            }
        }
        .frame(width: size.width, height: size.height, alignment: .center)
    }

    private func movingGrid(size: CGSize) -> some View {
        let height = rowHeight(for: size)
        let width = cellWidth(for: size)
        let urls = imageURLs
        return VStack(spacing: rowSpacing) {
            ForEach(0..<rowCount, id: \.self) { row in
                SplashRow(
                    urls: urls,
                    row: row,
                    width: size.width,
                    height: height,
                    cellWidth: width,
                    cellSpacing: cellSpacing,
                    speed: 18.0 + Double(row % 3) * 8.0,
                    reverse: row % 2 != 0
                )
                .frame(width: size.width, height: height)
                .clipped()
                .id("\(Int(size.width))-\(row)")
            }
        }
        .frame(width: size.width, height: size.height, alignment: .center)
    }
}

private struct SplashRow: View {
    let urls: [String]
    let row: Int
    let width: CGFloat
    let height: CGFloat
    let cellWidth: CGFloat
    let cellSpacing: CGFloat
    let speed: Double
    let reverse: Bool

    @State private var offset: CGFloat
    @State private var didStart = false

    init(
        urls: [String],
        row: Int,
        width: CGFloat,
        height: CGFloat,
        cellWidth: CGFloat,
        cellSpacing: CGFloat,
        speed: Double,
        reverse: Bool
    ) {
        self.urls = urls
        self.row = row
        self.width = width
        self.height = height
        self.cellWidth = cellWidth
        self.cellSpacing = cellSpacing
        self.speed = speed
        self.reverse = reverse
        let period = cellWidth + cellSpacing
        let count = Int(ceil(width / period)) + 2
        let rowWidth = period * CGFloat(count)
        _offset = State(initialValue: reverse ? -rowWidth : 0)
    }

    var body: some View {
        let period = cellWidth + cellSpacing
        let count = Int(ceil(width / period)) + 2
        let rowWidth = period * CGFloat(count)
        HStack(spacing: cellSpacing) {
            ForEach(0..<(count * 2), id: \.self) { index in
                let patternIndex = index % count
                let url = urls.isEmpty ? "" : urls[(row * 8 + patternIndex) % urls.count]
                SplashCell(url: url)
                    .frame(width: cellWidth, height: height)
            }
        }
        .frame(width: width, height: height, alignment: .leading)
        .offset(x: offset)
        .onAppear {
            guard !didStart else { return }
            didStart = true
            let duration = max(0.1, Double(rowWidth) / max(1, speed))
            withAnimation(.linear(duration: duration).repeatForever(autoreverses: false)) {
                offset = reverse ? 0 : -rowWidth
            }
        }
    }
}

private struct SplashCell: View {
    let url: String
    @Environment(\.displayScale) private var displayScale

    var body: some View {
        Color.clear
            .overlay {
                GeometryReader { geometry in
                    let target = max(geometry.size.width, geometry.size.height) * displayScale
                    CachedImageView(url: url, contentMode: .fill, maxPixelSize: target, darkPlaceholder: true)
                }
            }
            .clipShape(RoundedRectangle(cornerRadius: 8, style: .continuous))
            .clipped()
    }
}
