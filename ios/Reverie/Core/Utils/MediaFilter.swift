import Foundation

enum MediaFilterType: String, CaseIterable, Sendable {
    case all
    case image
    case video

    var label: String {
        switch self {
        case .all: return "全部"
        case .image: return "图片"
        case .video: return "视频"
        }
    }
}

struct MediaFilterState: Equatable, Sendable {
    var type: MediaFilterType = .all
    var dateMode: String = "range"
    var dateStart: String = ""
    var dateEnd: String = ""
    var dateSingle: String = ""
    var selectedTags: [String] = []
    var selectedTag: String?

    static let `default` = MediaFilterState()

    var effectiveTags: [String] {
        let raw = selectedTags.isEmpty ? (selectedTag.map { [$0] } ?? []) : selectedTags
        var seen = Set<String>()
        var result: [String] = []
        for tag in raw {
            let trimmed = tag.trimmingCharacters(in: .whitespacesAndNewlines)
            guard !trimmed.isEmpty else { continue }
            let key = trimmed.lowercased()
            if seen.insert(key).inserted {
                result.append(trimmed)
            }
        }
        return result
    }

    var isActive: Bool {
        type != .all || !effectiveTags.isEmpty || !dateStart.isEmpty || !dateEnd.isEmpty || !dateSingle.isEmpty
    }
}

enum MediaFiltering {
    static func mediaType(_ item: MediaItem) -> String {
        Normalization.resolveMediaType(url: item.url, mediaType: item.mediaType.map { .string($0) })
    }

    static func dateKey(_ item: MediaItem) -> String {
        DateUtils.toLocalDateKey(item.dateAdded)
    }

    static func availableDateKeys(_ images: [MediaItem]) -> [String] {
        Array(Set(images.map(dateKey))).sorted()
    }

    static func allTags(_ albums: [Album]) -> [String] {
        var seen = Set<String>()
        var tags: [String] = []
        for album in albums {
            for image in album.images {
                for tag in image.tags ?? [] {
                    let trimmed = tag.trimmingCharacters(in: .whitespacesAndNewlines)
                    guard !trimmed.isEmpty else { continue }
                    if seen.insert(trimmed.lowercased()).inserted {
                        tags.append(trimmed)
                    }
                }
            }
        }
        return tags.sorted { $0.localizedCaseInsensitiveCompare($1) == .orderedAscending }
    }

    static func apply(_ images: [MediaItem], filter: MediaFilterState) -> [MediaItem] {
        let selectedTags = filter.effectiveTags
        return images.filter { image in
            if filter.type != .all && mediaType(image) != filter.type.rawValue {
                return false
            }
            let imageDate = dateKey(image)
            if filter.dateMode == "single" {
                if !filter.dateSingle.isEmpty && imageDate != filter.dateSingle { return false }
            } else {
                if !filter.dateStart.isEmpty && imageDate < filter.dateStart { return false }
                if !filter.dateEnd.isEmpty && imageDate > filter.dateEnd { return false }
            }
            if !selectedTags.isEmpty {
                let imageTags = Set((image.tags ?? []).map { $0.trimmingCharacters(in: .whitespacesAndNewlines).lowercased() }.filter { !$0.isEmpty })
                if !selectedTags.allSatisfy({ imageTags.contains($0.lowercased()) }) {
                    return false
                }
            }
            return true
        }
    }

    static func albumMatches(_ album: Album, filter: MediaFilterState) -> Bool {
        if album.images.isEmpty { return true }
        return !apply(album.images, filter: filter).isEmpty
    }
}
