import Foundation

struct APIError: Error, LocalizedError, Equatable, Sendable {
    let message: String
    let status: Int
    let code: String?

    var errorDescription: String? { message }
}

enum APIConfig {
    static var baseURL: String {
        let raw = (Bundle.main.object(forInfoDictionaryKey: "API_BASE_URL") as? String) ?? ""
        return raw.trimmingCharacters(in: .whitespacesAndNewlines).trimmingCharacters(in: CharacterSet(charactersIn: "/"))
    }

    static var deviceName: String {
        "Reverie · iOS \(ProcessInfo.processInfo.operatingSystemVersionString)"
    }
}

struct APIClient: Sendable {
    let baseURL: String

    init(baseURL: String = APIConfig.baseURL) {
        self.baseURL = baseURL
    }

    func request(
        path: String,
        method: String = "GET",
        body: JSONValue? = nil,
        accessToken: String? = nil
    ) async throws -> (Data, HTTPURLResponse) {
        guard !baseURL.isEmpty, let url = URL(string: baseURL + path) else {
            throw APIError(message: "未配置 API 地址", status: 0, code: nil)
        }
        var request = URLRequest(url: url)
        request.httpMethod = method
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        if let body {
            request.httpBody = try body.encodedData()
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        }
        if let accessToken {
            request.setValue("Bearer \(accessToken)", forHTTPHeaderField: "Authorization")
        }
        let (data, response) = try await URLSession.shared.data(for: request)
        guard let http = response as? HTTPURLResponse else {
            throw APIError(message: "网络响应异常", status: 0, code: nil)
        }
        return (data, http)
    }

    static func readError(data: Data, status: Int, fallback: String) -> APIError {
        if let value = try? JSONValue.decode(from: data),
           let object = value.objectValue {
            let message = object["error"]?.stringValue ?? fallback
            let code = object["code"]?.stringValue
            return APIError(message: message.isEmpty ? fallback : message, status: status, code: code)
        }
        return APIError(message: fallback, status: status, code: nil)
    }

    static func decode<T: Decodable>(_ type: T.Type, from data: Data, fallback: String, status: Int) throws -> T {
        do {
            return try JSONDecoder().decode(type, from: data)
        } catch {
            throw APIError(message: fallback, status: status, code: nil)
        }
    }
}
