import UIKit
import ImageIO

private struct DecodedImage: @unchecked Sendable {
    let cgImage: CGImage
    let cost: Int
}

private final class ImageDataCache: @unchecked Sendable {
    static let shared = ImageDataCache()
    private let cache = NSCache<NSString, NSData>()

    private init() {
        cache.countLimit = 300
        cache.totalCostLimit = 96 * 1024 * 1024
    }

    func data(for urlString: String) -> Data? {
        cache.object(forKey: urlString as NSString) as Data?
    }

    func store(_ data: Data, for urlString: String) {
        cache.setObject(data as NSData, forKey: urlString as NSString, cost: data.count)
    }
}

@MainActor
final class ImagePipeline {
    static let shared = ImagePipeline()

    private let cache = NSCache<NSString, UIImage>()
    private var inFlight: [String: Task<DecodedImage?, Never>] = [:]

    private init() {
        cache.countLimit = 300
        cache.totalCostLimit = 128 * 1024 * 1024
    }

    nonisolated static func bucketSize(_ raw: CGFloat) -> Int {
        let clamped = min(2400, max(160, raw))
        let rounded = Int((clamped / 100.0).rounded(.up)) * 100
        return max(200, min(2400, rounded))
    }

    func cachedImage(for urlString: String, maxPixelSize: CGFloat) -> UIImage? {
        let size = Self.bucketSize(maxPixelSize)
        return cache.object(forKey: "\(urlString)#\(size)" as NSString)
    }

    func bestCachedImage(for urlString: String) -> UIImage? {
        for size in stride(from: 2400, through: 200, by: -100) {
            if let image = cache.object(forKey: "\(urlString)#\(size)" as NSString) {
                return image
            }
        }
        return nil
    }

    func image(for urlString: String, maxPixelSize: CGFloat) async -> UIImage? {
        let trimmed = urlString.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty, let url = URL(string: trimmed), !Self.isLikelyVideoURL(trimmed) else {
            return nil
        }
        let size = Self.bucketSize(maxPixelSize)
        let key = "\(trimmed)#\(size)"
        if let cached = cache.object(forKey: key as NSString) {
            return cached
        }
        if let task = inFlight[key] {
            let decoded = await task.value
            guard let decoded else { return nil }
            let image = UIImage(cgImage: decoded.cgImage)
            cache.setObject(image, forKey: key as NSString, cost: decoded.cost)
            return image
        }
        let task = Task.detached(priority: .userInitiated) {
            await Self.fetchDecoded(url: url, maxPixelSize: size)
        }
        inFlight[key] = task
        let decoded = await task.value
        inFlight[key] = nil
        guard let decoded else { return nil }
        let image = UIImage(cgImage: decoded.cgImage)
        cache.setObject(image, forKey: key as NSString, cost: decoded.cost)
        return image
    }

    private nonisolated static func isLikelyVideoURL(_ urlString: String) -> Bool {
        guard let url = URL(string: urlString) else { return false }
        let ext = url.pathExtension.lowercased()
        return ["mp4", "mov", "m4v", "webm", "avi", "mkv", "flv", "wmv"].contains(ext)
    }

    private nonisolated static func fetchDecoded(url: URL, maxPixelSize: Int) async -> DecodedImage? {
        let cacheKey = url.absoluteString
        if let cachedData = ImageDataCache.shared.data(for: cacheKey) {
            return await Task.detached(priority: .userInitiated) {
                Self.downsample(data: cachedData, maxPixelSize: maxPixelSize)
            }.value
        }
        do {
            var request = URLRequest(url: url)
            request.cachePolicy = .returnCacheDataElseLoad
            let (data, response) = try await URLSession.shared.data(for: request)
            if let http = response as? HTTPURLResponse, !(200..<300).contains(http.statusCode) {
                return nil
            }
            guard !Task.isCancelled else { return nil }
            ImageDataCache.shared.store(data, for: cacheKey)
            return await Task.detached(priority: .userInitiated) {
                Self.downsample(data: data, maxPixelSize: maxPixelSize)
            }.value
        } catch {
            return nil
        }
    }

    private nonisolated static func downsample(data: Data, maxPixelSize: Int) -> DecodedImage? {
        let sourceOptions: [CFString: Any] = [kCGImageSourceShouldCache: false]
        guard let source = CGImageSourceCreateWithData(data as CFData, sourceOptions as CFDictionary) else {
            return nil
        }
        let options: [CFString: Any] = [
            kCGImageSourceCreateThumbnailFromImageAlways: true,
            kCGImageSourceShouldCacheImmediately: true,
            kCGImageSourceCreateThumbnailWithTransform: true,
            kCGImageSourceThumbnailMaxPixelSize: maxPixelSize
        ]
        guard let cgImage = CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary) else {
            return nil
        }
        return DecodedImage(cgImage: cgImage, cost: cgImage.width * cgImage.height * 4)
    }
}
