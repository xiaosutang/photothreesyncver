import SwiftUI

struct MainTabView: View {
    @Environment(AppState.self) private var app
    @State private var showQuickAdd = false

    var body: some View {
        @Bindable var app = app
        ZStack(alignment: .bottom) {
            TabView(selection: $app.selectedTab) {
                Tab("相册", systemImage: "photo.on.rectangle", value: AppTab.albums) {
                    AlbumsView()
                }
                Tab("时间线", systemImage: "clock.arrow.circlepath", value: AppTab.timeline) {
                    TimelineView()
                }
                Tab("统计", systemImage: "chart.bar", value: AppTab.statistics) {
                    StatisticsView()
                }
                Tab("我的", systemImage: "person.crop.circle", value: AppTab.profile) {
                    ProfileHomeView()
                }
            }

            Button {
                showQuickAdd = true
            } label: {
                Image(systemName: "plus")
                    .font(.title2.weight(.semibold))
                    .foregroundStyle(.white)
                    .frame(width: 52, height: 52)
                    .glassEffect(.regular.tint(app.library.palette.primary), in: Circle())
            }
            .padding(.bottom, 72)
            .accessibilityLabel("添加新媒体")
        }
        .sheet(isPresented: $showQuickAdd) {
            AddImageView(fixedAlbumId: nil)
        }
    }
}

struct PlaceholderPage: View {
    let title: String
    let subtitle: String

    var body: some View {
        NavigationStack {
            VStack(spacing: 12) {
                Text(title)
                    .font(.title2.weight(.semibold))
                Text(subtitle)
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
                    .multilineTextAlignment(.center)
            }
            .padding(24)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .screenBackground()
            .navigationTitle(title)
        }
    }
}
