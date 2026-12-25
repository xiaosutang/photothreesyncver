import SwiftUI
import Charts

struct StatisticsView: View {
    @Environment(AppState.self) private var app
    @State private var xpHistoryExpanded = false

    private var levelInfo: LevelingResult {
        Leveling.calculateLevel(app.library.leveling.totalXp)
    }

    private var streaks: (total: Int, consecutive: Int) {
        DateUtils.calculateCheckinStreaks(app.library.leveling.checkInHistory)
    }

    private var mediaCounts: (images: Int, videos: Int) {
        var images = 0
        var videos = 0
        for album in app.library.albums {
            for image in album.images {
                if MediaFiltering.mediaType(image) == "video" {
                    videos += 1
                } else {
                    images += 1
                }
            }
        }
        return (images, videos)
    }

    private struct XpDayPoint: Identifiable {
        let id: String
        let label: String
        let amount: Int
    }

    private var recentXp: [XpDayPoint] {
        let calendar = Calendar.current
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.dateFormat = "yyyy-MM-dd"
        let shortFormatter = DateFormatter()
        shortFormatter.locale = Locale(identifier: "zh_CN")
        shortFormatter.dateFormat = "M/d"

        var totals: [String: Int] = [:]
        for entry in app.library.leveling.xpHistory {
            let key = DateUtils.toLocalDateKey(entry.timestamp)
            totals[key, default: 0] += entry.amount
        }

        return (0..<7).reversed().map { offset in
            let date = calendar.date(byAdding: .day, value: -offset, to: Date()) ?? Date()
            let key = formatter.string(from: date)
            return XpDayPoint(id: key, label: shortFormatter.string(from: date), amount: totals[key] ?? 0)
        }
    }

    private var recentXpHistory: [XpHistoryEntry] {
        Array(app.library.leveling.xpHistory.prefix(50))
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 16) {
                    overviewSection
                    levelSection
                    xpChartSection
                    checkinCalendarSection
                    xpHistorySection
                }
                .padding(.horizontal, 16)
                .padding(.vertical, 12)
            }
            .navigationTitle("统计")
            .screenBackground()
        }
    }

    private var overviewSection: some View {
        let counts = mediaCounts
        return SectionCard("数据概览") {
            LazyVGrid(columns: [GridItem(.flexible(), spacing: 12), GridItem(.flexible(), spacing: 12)], spacing: 12) {
                statTile("相册", "\(app.library.albums.count)", "rectangle.stack")
                statTile("媒体", "\(app.library.imageCount)", "photo.on.rectangle")
                statTile("图片 / 视频", "\(counts.images) / \(counts.videos)", "play.rectangle")
                statTile("文件夹", "\(app.library.folders.count)", "folder")
                statTile("空间", "\(app.library.spaces.count)", "square.stack.3d.up")
                statTile("回收站", "\(app.library.trash.count)", "trash")
            }
        }
    }

    private var levelSection: some View {
        SectionCard("签到与等级") {
            HStack(alignment: .firstTextBaseline) {
                Text("Lv.\(levelInfo.level)")
                    .font(.title.weight(.bold))
                Spacer()
                Text("\(app.library.leveling.totalXp) XP")
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
            }
            if levelInfo.isMaxLevel {
                Text("已达到最高等级")
                    .font(.footnote)
                    .foregroundStyle(.secondary)
            } else {
                ProgressView(value: Double(levelInfo.progress), total: Double(max(1, levelInfo.xpForNext)))
                Text("距离下一级还需 \(max(0, levelInfo.xpForNext - levelInfo.progress)) XP")
                    .font(.footnote)
                    .foregroundStyle(.secondary)
            }
            HStack(spacing: 12) {
                VStack(alignment: .leading, spacing: 2) {
                    Text("累计签到 \(streaks.total) 天")
                        .font(.subheadline)
                    Text("连续签到 \(streaks.consecutive) 天")
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                }
                Spacer()
                Button {
                    app.library.checkIn()
                } label: {
                    Text(app.library.todayCheckedIn ? "今日已签到" : "每日签到 +5 XP")
                }
                .buttonStyle(GlassPrimaryButtonStyle())
                .frame(width: 160)
                .disabled(app.library.todayCheckedIn)
            }
            Text("每日登录 +10 XP，上传图片 +2 XP，每日经验上限 50 XP")
                .font(.caption)
                .foregroundStyle(.tertiary)
        }
    }

    private var xpChartSection: some View {
        SectionCard("最近 7 天经验") {
            Chart(recentXp) { item in
                BarMark(
                    x: .value("日期", item.label),
                    y: .value("经验", item.amount)
                )
                .foregroundStyle(app.library.palette.primary)
                .cornerRadius(4)
            }
            .frame(height: 160)
        }
    }

    private struct CheckinMonthData {
        let leading: Int
        let days: [Int]
        let year: Int
        let month: Int
        let checkSet: Set<String>
        let formatter: DateFormatter
        let calendar: Calendar
        let today: Date
    }

    private var checkinMonth: CheckinMonthData {
        let calendar = Calendar.current
        let today = Date()
        let monthComponents = calendar.dateComponents([.year, .month], from: today)
        let firstDay = calendar.date(from: monthComponents) ?? today
        let dayRange = calendar.range(of: .day, in: .month, for: firstDay) ?? 1..<1
        let leading = (calendar.component(.weekday, from: firstDay) - 1 + 7) % 7
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.dateFormat = "yyyy-MM-dd"
        return CheckinMonthData(
            leading: leading,
            days: Array(dayRange),
            year: monthComponents.year ?? 2026,
            month: monthComponents.month ?? 1,
            checkSet: Set(app.library.leveling.checkInHistory),
            formatter: formatter,
            calendar: calendar,
            today: today
        )
    }

    private var checkinCalendarSection: some View {
        let data = checkinMonth
        return SectionCard("签到日历") {
            VStack(spacing: 8) {
                HStack {
                    ForEach(["日", "一", "二", "三", "四", "五", "六"], id: \.self) { weekday in
                        Text(weekday)
                            .font(.caption2)
                            .foregroundStyle(.secondary)
                            .frame(maxWidth: .infinity)
                    }
                }
                LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 4), count: 7), spacing: 6) {
                    ForEach(0..<data.leading, id: \.self) { _ in
                        Color.clear.frame(height: 30)
                    }
                    ForEach(data.days, id: \.self) { day in
                        let components = DateComponents(year: data.year, month: data.month, day: day)
                        let date = data.calendar.date(from: components) ?? data.today
                        let key = data.formatter.string(from: date)
                        let checked = data.checkSet.contains(key)
                        let isToday = data.calendar.isDate(date, inSameDayAs: data.today)
                        Text("\(day)")
                            .font(.caption.weight(checked ? .bold : .regular))
                            .foregroundStyle(checked ? Color.white : Color.primary)
                            .frame(maxWidth: .infinity)
                            .frame(height: 30)
                            .background(
                                RoundedRectangle(cornerRadius: 8, style: .continuous)
                                    .fill(checked ? app.library.palette.primary : Color.clear)
                            )
                            .overlay(
                                RoundedRectangle(cornerRadius: 8, style: .continuous)
                                    .strokeBorder(isToday ? app.library.palette.primary : Color.clear, lineWidth: 1)
                            )
                    }
                }
            }
        }
    }

    private var xpHistorySection: some View {
        SectionCard("经验记录") {
            DisclosureGroup(isExpanded: $xpHistoryExpanded) {
                if app.library.leveling.xpHistory.isEmpty {
                    Text("暂无经验记录")
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                } else {
                    VStack(spacing: 8) {
                        ForEach(recentXpHistory.indices, id: \.self) { index in
                            let entry = recentXpHistory[index]
                            HStack {
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(entry.reason)
                                        .font(.subheadline)
                                    Text(DateUtils.formatDisplayDate(entry.timestamp))
                                        .font(.caption2)
                                        .foregroundStyle(.tertiary)
                                }
                                Spacer()
                                Text("+\(entry.amount) XP")
                                    .font(.subheadline.weight(.semibold))
                                    .foregroundStyle(app.library.palette.primary)
                            }
                        }
                    }
                    .padding(.top, 8)
                }
            } label: {
                Text("经验记录（\(app.library.leveling.xpHistory.count) 条）")
                    .font(.subheadline.weight(.medium))
            }
        }
    }

    private func statTile(_ title: String, _ value: String, _ icon: String) -> some View {
        HStack(spacing: 10) {
            Image(systemName: icon)
                .foregroundStyle(app.library.palette.primary)
                .frame(width: 24)
            VStack(alignment: .leading, spacing: 2) {
                Text(title)
                    .font(.caption)
                    .foregroundStyle(.secondary)
                Text(value)
                    .font(.headline)
            }
            Spacer()
        }
        .padding(10)
        .background(Color.gray.opacity(0.08), in: RoundedRectangle(cornerRadius: 12, style: .continuous))
    }
}
