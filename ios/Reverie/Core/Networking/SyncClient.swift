import Foundation

enum SyncPutResult: Sendable {
    case ok(revision: Int, updatedAt: String?)
    case conflict(serverRevision: Int, serverUpdatedAt: String?, serverData: JSONValue?)
}

struct SyncClient: Sendable {
    private let api: APIClient

    init(api: APIClient = APIClient()) {
        self.api = api
    }

    private struct PutBody: Encodable {
        let baseRevision: Int
        let data: JSONValue
        let deviceId: String
    }

    private struct PutResponse: Decodable {
        let revision: Int
        let updatedAt: String?
    }

    private struct ConflictResponse: Decodable {
        let serverRevision: Int?
        let serverUpdatedAt: String?
        let serverData: JSONValue?
    }

    func fetchStatus(accessToken: String) async throws -> CloudStatus {
        let (data, response) = try await api.request(path: "/api/sync/status", accessToken: accessToken)
        guard (200..<300).contains(response.statusCode) else {
            throw APIClient.readError(data: data, status: response.statusCode, fallback: "检查云端状态失败")
        }
        return try APIClient.decode(CloudStatus.self, from: data, fallback: "检查云端状态失败", status: response.statusCode)
    }

    func fetchLibrary(accessToken: String) async throws -> CloudLibrary {
        let (data, response) = try await api.request(path: "/api/sync", accessToken: accessToken)
        guard (200..<300).contains(response.statusCode) else {
            throw APIClient.readError(data: data, status: response.statusCode, fallback: "读取云端数据失败")
        }
        return try APIClient.decode(CloudLibrary.self, from: data, fallback: "读取云端数据失败", status: response.statusCode)
    }

    func putLibrary(accessToken: String, baseRevision: Int, data: JSONValue, deviceId: String) async throws -> SyncPutResult {
        let body = PutBody(baseRevision: baseRevision, data: data, deviceId: deviceId)
        let (responseData, response) = try await api.request(path: "/api/sync", method: "PUT", body: Normalization.encode(body), accessToken: accessToken)
        if response.statusCode == 409 {
            let conflict = try? JSONDecoder().decode(ConflictResponse.self, from: responseData)
            return .conflict(
                serverRevision: conflict?.serverRevision ?? 0,
                serverUpdatedAt: conflict?.serverUpdatedAt,
                serverData: conflict?.serverData
            )
        }
        guard (200..<300).contains(response.statusCode) else {
            throw APIClient.readError(data: responseData, status: response.statusCode, fallback: "上传云端数据失败")
        }
        let decoded = try APIClient.decode(PutResponse.self, from: responseData, fallback: "上传云端数据失败", status: response.statusCode)
        return .ok(revision: decoded.revision, updatedAt: decoded.updatedAt)
    }

    func fetchHistory(accessToken: String) async throws -> JSONValue {
        let (data, response) = try await api.request(path: "/api/sync/history", accessToken: accessToken)
        guard (200..<300).contains(response.statusCode) else {
            throw APIClient.readError(data: data, status: response.statusCode, fallback: "读取云端历史失败")
        }
        return (try? JSONValue.decode(from: data)) ?? .null
    }
}
