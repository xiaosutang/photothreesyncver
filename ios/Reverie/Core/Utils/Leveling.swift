import Foundation

struct LevelingResult: Equatable, Sendable {
    var level: Int
    var progress: Int
    var xpForNext: Int
    var totalXpForNext: Int
    var isMaxLevel: Bool
}

enum Leveling {
    static func sanitize(_ input: LevelingData?) -> LevelingData {
        guard let input else { return .default }
        let totalXp = max(0, input.totalXp)
        let checkInHistory = Array(Set(input.checkInHistory)).sorted()
        let xpHistory = input.xpHistory
        let dailyXpGained = max(0, input.dailyXpGained)
        return LevelingData(
            totalXp: totalXp,
            checkInHistory: checkInHistory,
            lastLoginDate: input.lastLoginDate,
            dailyXpGained: dailyXpGained,
            xpHistory: xpHistory
        )
    }

    static func merge(_ left: LevelingData?, _ right: LevelingData?) -> LevelingData {
        let a = sanitize(left)
        let b = sanitize(right)
        let lastLoginDate: String?
        if let leftDate = a.lastLoginDate, let rightDate = b.lastLoginDate {
            lastLoginDate = leftDate >= rightDate ? leftDate : rightDate
        } else {
            lastLoginDate = a.lastLoginDate ?? b.lastLoginDate
        }

        let dailyXpGained: Int
        if lastLoginDate == nil {
            dailyXpGained = 0
        } else if a.lastLoginDate == lastLoginDate && b.lastLoginDate == lastLoginDate {
            dailyXpGained = max(a.dailyXpGained, b.dailyXpGained)
        } else if a.lastLoginDate == lastLoginDate {
            dailyXpGained = a.dailyXpGained
        } else {
            dailyXpGained = b.dailyXpGained
        }

        var seen = Set<String>()
        var xpHistory: [XpHistoryEntry] = []
        for entry in a.xpHistory + b.xpHistory {
            let key = "\(entry.timestamp)|\(entry.reason)|\(entry.amount)"
            if !seen.contains(key) {
                seen.insert(key)
                xpHistory.append(entry)
            }
        }
        xpHistory.sort { x, y in
            let xTime = parseDate(x.timestamp)?.timeIntervalSince1970 ?? 0
            let yTime = parseDate(y.timestamp)?.timeIntervalSince1970 ?? 0
            return yTime < xTime
        }

        return LevelingData(
            totalXp: max(a.totalXp, b.totalXp),
            checkInHistory: Array(Set(a.checkInHistory + b.checkInHistory)).sorted(),
            lastLoginDate: lastLoginDate,
            dailyXpGained: dailyXpGained,
            xpHistory: xpHistory
        )
    }

    static func calculateLevel(_ totalXpInput: Int) -> LevelingResult {
        let totalXp = max(0, totalXpInput)
        var level = 1
        var xpForNextLevel = 10
        var totalXpForCurrentLevel = 0

        while totalXp >= totalXpForCurrentLevel + xpForNextLevel {
            totalXpForCurrentLevel += xpForNextLevel
            level += 1
            xpForNextLevel += 5
            if level >= 50 {
                return LevelingResult(
                    level: 50,
                    progress: min(totalXp - totalXpForCurrentLevel, xpForNextLevel),
                    xpForNext: xpForNextLevel,
                    totalXpForNext: totalXpForCurrentLevel + xpForNextLevel,
                    isMaxLevel: true
                )
            }
        }

        return LevelingResult(
            level: level,
            progress: totalXp - totalXpForCurrentLevel,
            xpForNext: xpForNextLevel,
            totalXpForNext: totalXpForCurrentLevel + xpForNextLevel,
            isMaxLevel: false
        )
    }

    private static func parseDate(_ value: String) -> Date? {
        let iso = ISO8601DateFormatter()
        iso.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        if let date = iso.date(from: value) { return date }
        iso.formatOptions = [.withInternetDateTime]
        return iso.date(from: value)
    }
}
