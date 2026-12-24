import Foundation

struct WebDAVClient: Sendable {
    func upload(baseURL: String, username: String, password: String, filename: String, data: Data) async throws {
        let url = try targetURL(baseURL: baseURL, filename: filename)
        var request = URLRequest(url: url)
        request.httpMethod = "PUT"
        request.httpBody = data
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        applyAuth(&request, username: username, password: password)
        let (_, response) = try await URLSession.shared.data(for: request)
        guard let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode) else {
            let status = (response as? HTTPURLResponse)?.statusCode ?? 0
            throw APIError(message: "上传到 WebDAV 失败（HTTP \(status)）", status: status, code: nil)
        }
    }

    func download(baseURL: String, username: String, password: String, filename: String) async throws -> Data {
        let url = try targetURL(baseURL: baseURL, filename: filename)
        var request = URLRequest(url: url)
        request.httpMethod = "GET"
        applyAuth(&request, username: username, password: password)
        let (data, response) = try await URLSession.shared.data(for: request)
        guard let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode) else {
            let status = (response as? HTTPURLResponse)?.statusCode ?? 0
            throw APIError(message: "从 WebDAV 读取失败（HTTP \(status)）", status: status, code: nil)
        }
        return data
    }

    private func targetURL(baseURL: String, filename: String) throws -> URL {
        let base = baseURL.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !base.isEmpty else {
            throw APIError(message: "请填写 WebDAV 服务器地址", status: 0, code: nil)
        }
        let cleanName = filename.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            ? "gallery_backup.json"
            : filename.trimmingCharacters(in: .whitespacesAndNewlines)
        let encodedName = cleanName.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed) ?? cleanName
        let full = base.hasSuffix("/") ? base + encodedName : base + "/" + encodedName
        guard let url = URL(string: full) else {
            throw APIError(message: "WebDAV 地址格式不正确", status: 0, code: nil)
        }
        return url
    }

    private func applyAuth(_ request: inout URLRequest, username: String, password: String) {
        let raw = "\(username):\(password)"
        let encoded = Data(raw.utf8).base64EncodedString()
        request.setValue("Basic \(encoded)", forHTTPHeaderField: "Authorization")
    }
}
