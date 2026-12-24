import SwiftUI

@main
struct ReverieApp: App {
    @State private var appState = AppState()

    var body: some Scene {
        WindowGroup {
            RootView()
                .environment(appState)
                .task {
                    await MainActor.run {
                        appState.start()
                    }
                }
        }
    }
}
