import SwiftUI

struct RootView: View {
    @Environment(AppState.self) private var app

    var body: some View {
        Group {
            if app.identity.onboarded {
                MainTabView()
            } else {
                WelcomeView()
            }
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
