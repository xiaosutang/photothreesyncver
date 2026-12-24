import SwiftUI

struct AppreciationView: View {
    @Environment(AppState.self) private var app
    @Environment(\.dismiss) private var dismiss

    @State private var images: [String] = []
    @State private var currentIndex = 0
    @State private var isPaused = false
    @State private var sessionTask: Task<Void, Never>?

    var body: some View {
        ZStack {
            Color.black.ignoresSafeArea()

            if images.isEmpty {
                ProgressView()
                    .tint(.white)
            } else {
                backgroundWall
                mainImage
                if app.library.appreciateShowTitle {
                    VStack {
                        Spacer()
                        Text("时光集 · Reverie")
                            .font(.system(size: 34, weight: .bold, design: .serif))
                            .foregroundStyle(.white.opacity(0.9))
                            .shadow(radius: 8)
                            .padding(.bottom, 48)
                    }
                    .allowsHitTesting(false)
                }
            }

            VStack {
                HStack {
                    Spacer()
                    Button {
                        dismiss()
                    } label: {
                        Image(systemName: "xmark")
                            .font(.headline)
                            .foregroundStyle(.white)
                            .padding(12)
                            .glassEffect(.regular, in: Circle())
                    }
                    .padding(20)
                }
                Spacer()
            }
        }
        .ignoresSafeArea()
        .statusBarHidden(true)
        .contentShape(Rectangle())
        .onTapGesture {
            isPaused.toggle()
        }
        .onAppear {
            buildImages()
            startSession()
        }
        .onDisappear {
            sessionTask?.cancel()
        }
    }

    private var mainImage: some View {
        GeometryReader { geometry in
            RemoteImageView(url: images[currentIndex % images.count], contentMode: .fit)
                .frame(maxWidth: geometry.size.width, maxHeight: geometry.size.height)
                .shadow(color: .black.opacity(0.5), radius: 24)
                .padding(24)
                .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
    }

    private var backgroundWall: some View {
        LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 4), count: 4), spacing: 4) {
            ForEach(0..<24, id: \.self) { index in
                if !images.isEmpty {
                    RemoteImageView(url: images[(index * 3) % images.count])
                        .frame(height: 110)
                        .clipped()
                        .opacity(0.22)
                        .blur(radius: 2)
                }
            }
        }
        .ignoresSafeArea()
    }

    private func buildImages() {
        let all = app.library.allImages.map(\.image.url).filter { !$0.isEmpty }
        let count = max(StorageKeys.appreciateCountMin, app.library.appreciateCount)
        if all.isEmpty {
            images = (0..<min(count, 24)).map { index in
                "https://picsum.photos/seed/reverie-appreciate-\(index)/1200/1600"
            }
        } else {
            images = Array(all.shuffled().prefix(count))
        }
    }

    private func startSession() {
        sessionTask?.cancel()
        sessionTask = Task {
            let duration = app.library.appreciateDuration
            if duration <= 0 {
                while !Task.isCancelled {
                    try? await Task.sleep(for: .seconds(4))
                    if Task.isCancelled { return }
                    if !isPaused { advance() }
                }
                return
            }
            let step = max(2.0, Double(duration) / Double(max(1, images.count)))
            var elapsed = 0.0
            while elapsed < Double(duration) && !Task.isCancelled {
                try? await Task.sleep(for: .milliseconds(500))
                if Task.isCancelled { return }
                if isPaused { continue }
                elapsed += 0.5
                if elapsed.truncatingRemainder(dividingBy: step) < 0.5 {
                    advance()
                }
            }
            if !Task.isCancelled {
                dismiss()
            }
        }
    }

    private func advance() {
        guard !images.isEmpty else { return }
        withAnimation(.easeInOut(duration: 0.6)) {
            currentIndex = (currentIndex + 1) % images.count
        }
    }
}
