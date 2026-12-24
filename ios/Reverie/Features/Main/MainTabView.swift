import SwiftUI

struct MainTabView: View {
    @Environment(AppState.self) private var app

    var body: some View {
        @Bindable var app = app
        TabView(selection: $app.selectedTab) {
            Tab("相册", systemImage: "photo.on.rectangle", value: AppTab.albums) {
                PlaceholderPage(title: "相册", subtitle: "相册与文件夹功能将在后续阶段迁移")
            }
            Tab("时间线", systemImage: "clock.arrow.circlepath", value: AppTab.timeline) {
                PlaceholderPage(title: "时间线", subtitle: "时间线功能将在后续阶段迁移")
            }
            Tab("统计", systemImage: "chart.bar", value: AppTab.statistics) {
                PlaceholderPage(title: "统计", subtitle: "统计与签到功能将在后续阶段迁移")
            }
            Tab("我的", systemImage: "person.crop.circle", value: AppTab.profile) {
                ProfileHomeView()
            }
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
