import Foundation

enum DateUtils {
    static func toLocalDateKey(_ date: Date) -> String {
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.dateFormat = "yyyy-MM-dd"
        return formatter.string(from: date)
    }

    static func toLocalDateKey(_ value: String) -> String {
        guard let date = parseISO(value) else {
            return String(value.prefix(10))
        }
        return toLocalDateKey(date)
    }

    static func todayLocalKey() -> String {
        toLocalDateKey(Date())
    }

    static func yesterdayLocalKey() -> String {
        let date = Calendar.current.date(byAdding: .day, value: -1, to: Date()) ?? Date()
        return toLocalDateKey(date)
    }

    static func parseISO(_ value: String) -> Date? {
        let iso = ISO8601DateFormatter()
        iso.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        if let date = iso.date(from: value) { return date }
        iso.formatOptions = [.withInternetDateTime]
        if let date = iso.date(from: value) { return date }
        let dateOnly = DateFormatter()
        dateOnly.locale = Locale(identifier: "en_US_POSIX")
        dateOnly.dateFormat = "yyyy-MM-dd"
        return dateOnly.date(from: value)
    }

    static func parseDateInput(_ input: String) -> String? {
        let trimmed = input.trimmingCharacters(in: .whitespacesAndNewlines)
        if trimmed.isEmpty { return nil }

        var year: Int?
        var month: Int?
        var day: Int?

        let fullPattern = try? NSRegularExpression(pattern: "^\\d{4}-\\d{2}-\\d{2}$")
        let fullRange = NSRange(trimmed.startIndex..<trimmed.endIndex, in: trimmed)
        if let fullPattern, fullPattern.firstMatch(in: trimmed, range: fullRange) != nil {
            let parts = trimmed.split(separator: "-").map(String.init)
            year = Int(parts[0])
            month = Int(parts[1])
            day = Int(parts[2])
        } else {
            let pattern = try? NSRegularExpression(pattern: "^(\\d{4})[年/\\-.]{1}(\\d{1,2})[月/\\-.]?(\\d{1,2})?[日]?$")
            if let pattern, let match = pattern.firstMatch(in: trimmed, range: fullRange) {
                year = rangeInt(trimmed, match.range(at: 1))
                month = rangeInt(trimmed, match.range(at: 2))
                day = match.range(at: 3).location == NSNotFound ? 1 : rangeInt(trimmed, match.range(at: 3))
            } else {
                return nil
            }
        }

        guard let year, let month, let day else { return nil }
        guard month >= 1, month <= 12, day >= 1, day <= 31 else { return nil }
        var components = DateComponents()
        components.year = year
        components.month = month
        components.day = day
        guard let date = Calendar.current.date(from: components) else { return nil }
        let check = Calendar.current.dateComponents([.year, .month, .day], from: date)
        guard check.year == year, check.month == month, check.day == day else { return nil }
        return String(format: "%04d-%02d-%02d", year, month, day)
    }

    private static func rangeInt(_ text: String, _ range: NSRange) -> Int? {
        guard range.location != NSNotFound, let swiftRange = Range(range, in: text) else { return nil }
        return Int(text[swiftRange])
    }

    static func calculateCheckinStreaks(_ checkInHistory: [String]) -> (total: Int, consecutive: Int) {
        guard !checkInHistory.isEmpty else { return (0, 0) }
        let set = Set(checkInHistory)
        var consecutive = 0
        var currentDate = Date()
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.dateFormat = "yyyy-MM-dd"

        if !set.contains(formatter.string(from: currentDate)) {
            currentDate = Calendar.current.date(byAdding: .day, value: -1, to: currentDate) ?? currentDate
        }
        while set.contains(formatter.string(from: currentDate)) {
            consecutive += 1
            currentDate = Calendar.current.date(byAdding: .day, value: -1, to: currentDate) ?? currentDate
        }
        return (set.count, consecutive)
    }

    static func formatDisplayDate(_ iso: String) -> String {
        guard let date = parseISO(iso) else { return iso }
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "zh_CN")
        formatter.dateStyle = .medium
        formatter.timeStyle = .short
        return formatter.string(from: date)
    }
}

enum TrashUtils {
    static let retentionDays = 30
    static let dayMs: Double = 24 * 60 * 60 * 1000
    static let retentionMs: Double = Double(retentionDays) * dayMs

    static func createTrashId() -> String {
        "trash-\(Int(Date().timeIntervalSince1970 * 1000))-\(String(UUID().uuidString.replacingOccurrences(of: "-", with: "").prefix(6)).lowercased())"
    }

    static func expiresAt(_ entry: TrashEntry) -> Double {
        guard let date = DateUtils.parseISO(entry.deletedAt) else { return .infinity }
        return date.timeIntervalSince1970 * 1000 + retentionMs
    }

    static func remainingDays(_ entry: TrashEntry, now: Double = Date().timeIntervalSince1970 * 1000) -> Int {
        let expires = expiresAt(entry)
        guard expires.isFinite else { return retentionDays }
        return max(0, Int(ceil((expires - now) / dayMs)))
    }

    static func isExpired(_ entry: TrashEntry, now: Double = Date().timeIntervalSince1970 * 1000) -> Bool {
        let expires = expiresAt(entry)
        return expires.isFinite && expires <= now
    }

    static func purgeExpired(_ trash: [TrashEntry], now: Double = Date().timeIntervalSince1970 * 1000) -> (trash: [TrashEntry], removed: Int) {
        let next = trash.filter { !isExpired($0, now: now) }
        return (next, trash.count - next.count)
    }
}
