import Foundation

struct AuthClient: Sendable {
    private let api: APIClient

    init(api: APIClient = APIClient()) {
        self.api = api
    }

    private struct CredentialsBody: Encodable {
        let username: String
        let password: String
        let deviceId: String
        let deviceName: String
    }

    private struct RefreshBody: Encodable {
        let refreshToken: String
        let deviceId: String
        let deviceName: String
    }

    private struct LogoutBody: Encodable {
        let refreshToken: String
    }

    private struct AuthResponse: Decodable {
        let user: AuthUser
        let accessToken: String
        let refreshToken: String
    }

    private struct DevicesResponse: Decodable {
        let devices: [CloudDevice]
    }

    private struct MeResponse: Decodable {
        struct User: Decodable {
            let id: String
            let username: String
            let createdAt: String?
        }
        let user: User
    }

    private func postCredentials(path: String, username: String, password: String, deviceId: String, deviceName: String, fallback: String) async throws -> AuthState {
        let body = CredentialsBody(username: username, password: password, deviceId: deviceId, deviceName: deviceName)
        let (data, response) = try await api.request(path: path, method: "POST", body: Normalization.encode(body))
        guard (200..<300).contains(response.statusCode) else {
            throw APIClient.readError(data: data, status: response.statusCode, fallback: fallback)
        }
        let decoded = try APIClient.decode(AuthResponse.self, from: data, fallback: fallback, status: response.statusCode)
        return AuthState(user: decoded.user, accessToken: decoded.accessToken, refreshToken: decoded.refreshToken)
    }

    func login(username: String, password: String, deviceId: String, deviceName: String = APIConfig.deviceName) async throws -> AuthState {
        try await postCredentials(path: "/api/auth/login", username: username, password: password, deviceId: deviceId, deviceName: deviceName, fallback: "登录失败")
    }

    func register(username: String, password: String, deviceId: String, deviceName: String = APIConfig.deviceName) async throws -> AuthState {
        try await postCredentials(path: "/api/auth/register", username: username, password: password, deviceId: deviceId, deviceName: deviceName, fallback: "注册失败")
    }

    func refresh(refreshToken: String, deviceId: String, deviceName: String = APIConfig.deviceName) async throws -> AuthState {
        let body = RefreshBody(refreshToken: refreshToken, deviceId: deviceId, deviceName: deviceName)
        let (data, response) = try await api.request(path: "/api/auth/refresh", method: "POST", body: Normalization.encode(body))
        guard (200..<300).contains(response.statusCode) else {
            throw APIClient.readError(data: data, status: response.statusCode, fallback: "刷新登录状态失败")
        }
        let decoded = try APIClient.decode(AuthResponse.self, from: data, fallback: "刷新登录状态失败", status: response.statusCode)
        return AuthState(user: decoded.user, accessToken: decoded.accessToken, refreshToken: decoded.refreshToken)
    }

    func logout(refreshToken: String) async {
        _ = try? await api.request(path: "/api/auth/logout", method: "POST", body: Normalization.encode(LogoutBody(refreshToken: refreshToken)))
    }

    func devices(accessToken: String) async throws -> [CloudDevice] {
        let (data, response) = try await api.request(path: "/api/auth/devices", accessToken: accessToken)
        guard (200..<300).contains(response.statusCode) else {
            throw APIClient.readError(data: data, status: response.statusCode, fallback: "读取登录设备失败")
        }
        return try APIClient.decode(DevicesResponse.self, from: data, fallback: "读取登录设备失败", status: response.statusCode).devices
    }

    func me(accessToken: String) async throws -> AuthUser {
        let (data, response) = try await api.request(path: "/api/auth/me", accessToken: accessToken)
        guard (200..<300).contains(response.statusCode) else {
            throw APIClient.readError(data: data, status: response.statusCode, fallback: "获取账号信息失败")
        }
        let decoded = try APIClient.decode(MeResponse.self, from: data, fallback: "获取账号信息失败", status: response.statusCode)
        return AuthUser(id: decoded.user.id, username: decoded.user.username)
    }
}
