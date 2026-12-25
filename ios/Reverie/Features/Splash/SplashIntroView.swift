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
        let period = width + cellSpacing
        let count = cellCount(for: size, cellWidth: width)
        let urls = imageURLs
        return SwiftUI.TimelineView(.animation(minimumInterval: 1.0 / 30.0)) { context in
            let time = context.date.timeIntervalSinceReferenceDate
            VStack(spacing: rowSpacing) {
                ForEach(0..<rowCount, id: \.self) { row in
                    let speed = 18.0 + Double(row % 3) * 8.0
                    let rawOffset = (time * speed).truncatingRemainder(dividingBy: Double(period))
                    let offset = row % 2 == 0 ? rawOffset : Double(period) - rawOffset
                    HStack(spacing: cellSpacing) {
                        ForEach(0..<count, id: \.self) { index in
                            SplashCell(url: url(at: row * 8 + index, urls: urls))
                                .frame(width: width, height: height)
                        }
                    }
                    .frame(width: size.width, height: height, alignment: .leading)
                    .offset(x: -CGFloat(offset))
                    .clipped()
                }
            }
            .frame(width: size.width, height: size.height, alignment: .center)
        }
    }
}

private struct SplashCell: View {
    let url: String

    var body: some View {
        Color.clear
            .overlay {
                if let urlValue = URL(string: url), !url.isEmpty {
                    AsyncImage(url: urlValue) { phase in
                        switch phase {
                        case .success(let image):
                            image
                                .resizable()
                                .aspectRatio(contentMode: .fill)
                        default:
                            placeholder
                        }
                    }
                } else {
                    placeholder
                }
            }
            .clipShape(RoundedRectangle(cornerRadius: 8, style: .continuous))
            .clipped()
    }

    private var placeholder: some View {
        ZStack {
            Color.white.opacity(0.06)
            Image(systemName: "sparkles")
                .font(.title3)
                .foregroundStyle(.white.opacity(0.65))
        }
    }
}
