import Foundation

enum Normalization {
    static func isRecord(_ value: JSONValue?) -> [String: JSONValue]? {
        guard let value else { return nil }
        return value.objectValue
    }

    static func has(_ object: [String: JSONValue], _ key: String) -> Bool {
        object[key] != nil
    }

    static func toText(_ value: JSONValue?, fallback: String = "") -> String {
        value?.stringValue ?? fallback
    }

    static func toOptionalText(_ value: JSONValue?) -> String? {
        guard let text = value?.stringValue else { return nil }
        return text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty ? nil : text
    }

    static func toFiniteNumber(_ value: JSONValue?, fallback: Double = 0) -> Double {
        guard let number = value?.numberValue, number.isFinite else { return fallback }
        return number
    }

    static func isValidDateString(_ value: String) -> Bool {
        let iso = ISO8601DateFormatter()
        iso.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        if iso.date(from: value) != nil { return true }
        let isoNoFraction = ISO8601DateFormatter()
        isoNoFraction.formatOptions = [.withInternetDateTime]
        if isoNoFraction.date(from: value) != nil { return true }
        let dateOnly = DateFormatter()
        dateOnly.locale = Locale(identifier: "en_US_POSIX")
        dateOnly.dateFormat = "yyyy-MM-dd"
        return dateOnly.date(from: value) != nil
    }

    static func toIsoString(_ value: JSONValue?) -> String {
        if let text = value?.stringValue, isValidDateString(text) {
            return text
        }
        return ISO8601DateFormatter().string(from: Date())
    }

    static func createId(prefix: String, index: Int) -> String {
        let millis = Int(Date().timeIntervalSince1970 * 1000)
        let random = String(UUID().uuidString.replacingOccurrences(of: "-", with: "").prefix(6)).lowercased()
        return "\(prefix)-\(millis)-\(index)-\(random)"
    }

    static func toGridSize(_ value: JSONValue?) -> Int? {
        guard let number = value?.intValue, StorageKeys.gridSizes.contains(number) else { return nil }
        return number
    }

    static func resolveMediaType(url: String, mediaType: JSONValue?) -> String {
        if let type = mediaType?.stringValue, type == "video" || type == "image" {
            return type
        }
        let clean = url.split(separator: "#").first?.split(separator: "?").first?.lowercased() ?? ""
        let ext = clean.split(separator: ".").last.map(String.init) ?? ""
        let videoExtensions = ["mp4", "webm", "mov", "m4v", "ogg", "ogv", "m3u8", "avi", "mkv", "flv"]
        return videoExtensions.contains(ext) ? "video" : "image"
    }

    static func normalizeImage(_ input: JSONValue?, index: Int) -> MediaItem? {
        guard let object = isRecord(input) else { return nil }
        let url = toText(object["url"]).trimmingCharacters(in: .whitespacesAndNewlines)
        guard !url.isEmpty else { return nil }

        let tags: [String] = (object["tags"]?.arrayValue ?? [])
            .compactMap { $0.stringValue }
            .map { $0.trimmingCharacters(in: .whitespacesAndNewlines) }
            .filter { !$0.isEmpty }

        let spaceIds: [String] = Set((object["spaceIds"]?.arrayValue ?? [])
            .compactMap { $0.stringValue }
            .map { $0.trimmingCharacters(in: .whitespacesAndNewlines) }
            .filter { !$0.isEmpty })
            .sorted()

        return MediaItem(
            id: {
                let value = toText(object["id"]).trimmingCharacters(in: .whitespacesAndNewlines)
                return value.isEmpty ? createId(prefix: "image", index: index) : value
            }(),
            url: url,
            title: toText(object["title"]),
            description: toText(object["description"]),
            dateAdded: toIsoString(object["dateAdded"]),
            mediaType: resolveMediaType(url: url, mediaType: object["mediaType"]),
            tags: tags,
            spaceIds: spaceIds.isEmpty ? nil : spaceIds
        )
    }

    static func normalizeAlbum(_ input: JSONValue?, index: Int) -> Album? {
        guard let object = isRecord(input) else { return nil }

        let images: [MediaItem] = (object["images"]?.arrayValue ?? [])
            .enumerated()
            .compactMap { imageIndex, value in normalizeImage(value, index: imageIndex) }

        var viewSettings: AlbumViewSettings?
        if let rawSettings = isRecord(object["viewSettings"]) {
            let gridSize = toGridSize(rawSettings["gridSize"]) ?? 3
            let mode = rawSettings["mode"]?.stringValue == "timeline" ? "timeline" : "grid"
            viewSettings = AlbumViewSettings(mode: mode, gridSize: gridSize)
        }

        return Album(
            id: {
                let value = toText(object["id"]).trimmingCharacters(in: .whitespacesAndNewlines)
                return value.isEmpty ? createId(prefix: "album", index: index) : value
            }(),
            name: toText(object["name"], fallback: "未命名相册"),
            description: toText(object["description"]),
            images: images,
            createdAt: toIsoString(object["createdAt"]),
            coverUrl: toOptionalText(object["coverUrl"]),
            folderId: toOptionalText(object["folderId"]),
            viewSettings: viewSettings
        )
    }

    static func normalizeAlbums(_ input: JSONValue?) -> [Album] {
        (input?.arrayValue ?? []).enumerated().compactMap { index, value in normalizeAlbum(value, index: index) }
    }

    static func normalizeFolder(_ input: JSONValue?, index: Int) -> FolderItem? {
        guard let object = isRecord(input) else { return nil }
        let id = toText(object["id"]).trimmingCharacters(in: .whitespacesAndNewlines)
        return FolderItem(
            id: id.isEmpty ? createId(prefix: "folder", index: index) : id,
            name: toText(object["name"], fallback: "未命名文件夹"),
            description: toText(object["description"]),
            coverUrl: toOptionalText(object["coverUrl"]),
            createdAt: toIsoString(object["createdAt"])
        )
    }

    static func normalizeFolders(_ input: JSONValue?) -> [FolderItem] {
        (input?.arrayValue ?? []).enumerated().compactMap { index, value in normalizeFolder(value, index: index) }
    }

    static func normalizeSpace(_ input: JSONValue?, index: Int) -> SpaceItem? {
        guard let object = isRecord(input) else { return nil }
        let id = toText(object["id"]).trimmingCharacters(in: .whitespacesAndNewlines)
        return SpaceItem(
            id: id.isEmpty ? createId(prefix: "space", index: index) : id,
            name: toText(object["name"], fallback: "未命名空间"),
            description: toText(object["description"]),
            coverUrl: toOptionalText(object["coverUrl"]),
            accent: toOptionalText(object["accent"]),
            isSystem: object["isSystem"]?.boolValue == true,
            createdAt: toIsoString(object["createdAt"])
        )
    }

    static func normalizeSpaces(_ input: JSONValue?) -> [SpaceItem] {
        (input?.arrayValue ?? []).enumerated().compactMap { index, value in normalizeSpace(value, index: index) }
    }

    static func mergeDefaultSpaces(_ spaces: [SpaceItem]) -> [SpaceItem] {
        var merged = spaces
        for defaultSpace in Defaults.spaces where !merged.contains(where: { $0.id == defaultSpace.id }) {
            merged.append(defaultSpace)
        }
        return merged
    }

    static func normalizeTrashEntry(_ input: JSONValue?, index: Int) -> TrashEntry? {
        guard let object = isRecord(input) else { return nil }
        guard let type = object["type"]?.stringValue, type == "album" || type == "image" else { return nil }
        let rawId = toText(object["id"]).trimmingCharacters(in: .whitespacesAndNewlines)
        let id = rawId.isEmpty ? createId(prefix: "trash", index: index) : rawId
        let deletedAt = toIsoString(object["deletedAt"])

        if type == "album" {
            guard let album = normalizeAlbum(object["album"], index: index) else { return nil }
            return TrashEntry(id: id, type: type, deletedAt: deletedAt, album: album, image: nil, albumId: nil, albumName: nil)
        }

        guard let image = normalizeImage(object["image"], index: index) else { return nil }
        let albumName = toText(object["albumName"]).trimmingCharacters(in: .whitespacesAndNewlines)
        return TrashEntry(
            id: id,
            type: type,
            deletedAt: deletedAt,
            album: nil,
            image: image,
            albumId: toText(object["albumId"]).trimmingCharacters(in: .whitespacesAndNewlines),
            albumName: albumName.isEmpty ? "未知相册" : albumName
        )
    }

    static func normalizeTrash(_ input: JSONValue?) -> [TrashEntry] {
        (input?.arrayValue ?? []).enumerated().compactMap { index, value in normalizeTrashEntry(value, index: index) }
    }

    static func normalizeProfile(_ input: JSONValue?, fallback: UserProfile = .default) -> UserProfile {
        guard let object = isRecord(input) else { return fallback }
        return UserProfile(
            name: toText(object["name"], fallback: fallback.name),
            signature: toText(object["signature"], fallback: fallback.signature),
            avatarUrl: toText(object["avatarUrl"], fallback: fallback.avatarUrl),
            id: toText(object["id"], fallback: fallback.id)
        )
    }

    static func normalizeXpHistory(_ input: JSONValue?) -> [XpHistoryEntry] {
        (input?.arrayValue ?? []).compactMap { entry in
            guard let object = isRecord(entry) else { return nil }
            return XpHistoryEntry(
                timestamp: toIsoString(object["timestamp"]),
                reason: toText(object["reason"], fallback: "经验"),
                amount: max(0, Int(toFiniteNumber(object["amount"]).rounded(.down)))
            )
        }
    }

    static func normalizeLeveling(_ input: JSONValue?, fallback: LevelingData = .default) -> LevelingData {
        guard let object = isRecord(input) else { return fallback }

        let legacyDate = object["lastCheckInDate"]?.stringValue
        let rawHistory: [String]
        if let history = object["checkInHistory"]?.arrayValue {
            rawHistory = history.compactMap { $0.stringValue }
        } else if let legacyDate {
            rawHistory = [legacyDate]
        } else {
            rawHistory = fallback.checkInHistory
        }

        let xpHistory = object["xpHistory"]?.arrayValue != nil
            ? normalizeXpHistory(object["xpHistory"])
            : fallback.xpHistory

        return LevelingData(
            totalXp: max(0, Int(toFiniteNumber(object["totalXp"], fallback: Double(fallback.totalXp)))),
            checkInHistory: Array(Set(rawHistory)).sorted(),
            lastLoginDate: object["lastLoginDate"]?.stringValue ?? fallback.lastLoginDate,
            dailyXpGained: max(0, Int(toFiniteNumber(object["dailyXpGained"], fallback: Double(fallback.dailyXpGained)))),
            xpHistory: xpHistory
        )
    }

    static func encode<T: Encodable>(_ value: T) -> JSONValue {
        guard let data = try? JSONEncoder().encode(value),
              let json = try? JSONValue.decode(from: data) else { return .null }
        return json
    }
}
