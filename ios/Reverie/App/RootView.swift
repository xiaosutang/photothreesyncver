import SwiftUI

struct RootView: View {
    @Environment(AppState.self) private var app
    @Environment(\.scenePhase) private var scenePhase
    @State private var showSplash = true

    var body: some View {
        ZStack {
            Group {
                if app.identity.onboarded {
                    if showSplash && app.library.introEnabled {
                        SplashIntroView(onFinish: { showSplash = false })
                            .transition(.opacity)
                    } else {
                        MainTabView()
                            .transition(.opacity)
                    }
                } else {
                    WelcomeView()
                }
            }
            .animation(.easeInOut(duration: 0.25), value: showSplash)

            if let toast = app.library.toast {
                VStack {
                    Spacer()
                    ToastOverlay(message: toast)
                        .padding(.bottom, 72)
                }
                .allowsHitTesting(false)
                .animation(.easeInOut(duration: 0.2), value: toast)
                .zIndex(20)
            }
        }
        .environment(\.reveriePalette, app.library.palette)
        .preferredColorScheme(app.library.mode == .dark ? .dark : .light)
        .tint(app.library.palette.primary)
        .environment(\.font, app.library.registeredFontName.map { Font.custom($0, size: 16) })
        .onChange(of: scenePhase) { _, newPhase in
            if newPhase == .active {
                app.sceneBecameActive()
            } else if newPhase == .background || newPhase == .inactive {
                app.sceneBecameInactive()
            }
        }
        .onChange(of: app.identity.onboarded) { _, onboarded in
            if !onboarded { showSplash = false }
        }
        .sheet(isPresented: Binding(
            get: { app.sync.conflict != nil },
            set: { isPresented in
                if !isPresented { app.sync.dismissConflict() }
            }
        )) {
            SyncConflictView()
        }
    }
}
