import Foundation

enum BackupError: Error, LocalizedError {
    case invalidFormat
    case invalidAlbums
    case invalidMedia
    case invalidFolders
    case invalidSpaces
    case invalidTrash

    var errorDescription: String? {
        switch self {
        case .invalidFormat: return "Invalid data format"
        case .invalidAlbums: return "Some albums are invalid"
        case .invalidMedia: return "Some media entries are invalid"
        case .invalidFolders: return "Some folders are invalid"
        case .invalidSpaces: return "Some spaces are invalid"
        case .invalidTrash: return "Some trash entries are invalid"
        }
    }
}

struct ParsedBackup: Equatable, Sendable {
    var data: JSONValue
    var legacyAlbumsOnly: Bool
}

@MainActor
enum BackupCodec {
    private static let isoFormatter: ISO8601DateFormatter = {
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return formatter
    }()

    private static func nowIso() -> String {
        isoFormatter.string(from: Date())
    }

    private static func read(_ name: StorageKeyName, fallback: JSONValue, store: LocalStore, accountUserId: String?) -> JSONValue {
        store.value(for: name, accountUserId: accountUserId) ?? fallback
    }

    private static func readString(_ name: StorageKeyName, fallback: String, store: LocalStore, accountUserId: String?) -> String {
        read(name, fallback: .string(fallback), store: store, accountUserId: accountUserId).stringValue ?? fallback
    }

    private static func readNumber(_ name: StorageKeyName, fallback: Double, store: LocalStore, accountUserId: String?) -> Double {
        read(name, fallback: .number(fallback), store: store, accountUserId: accountUserId).numberValue ?? fallback
    }

    private static func readBool(_ name: StorageKeyName, fallback: Bool, store: LocalStore, accountUserId: String?) -> Bool {
        read(name, fallback: .bool(fallback), store: store, accountUserId: accountUserId).boolValue ?? fallback
    }

    static func buildSnapshot(
        store: LocalStore,
        accountUserId: String?,
        includeWebdav: Bool = true,
        exportedAt: String? = nil
    ) -> JSONValue {
        var snapshot: [String: JSONValue] = [
            "version": .number(Double(StorageKeys.backupVersion)),
            "exportedAt": .string(exportedAt ?? nowIso()),
            "albums": read(.albums, fallback: .array([]), store: store, accountUserId: accountUserId),
            "folders": read(.folders, fallback: .array([]), store: store, accountUserId: accountUserId),
            "spaces": read(.spaces, fallback: Normalization.encode(Defaults.spaces), store: store, accountUserId: accountUserId),
            "trash": read(.trash, fallback: .array([]), store: store, accountUserId: accountUserId),
            "profile": read(.profile, fallback: Normalization.encode(UserProfile.default), store: store, accountUserId: accountUserId),
            "customFont": read(.font, fallback: .string(""), store: store, accountUserId: accountUserId),
            "gridSize": read(.gridSize, fallback: .number(Double(StorageKeys.defaultGridSize)), store: store, accountUserId: accountUserId),
            "levelingData": read(.leveling, fallback: Normalization.encode(LevelingData.default), store: store, accountUserId: accountUserId),
            "themeName": read(.themeName, fallback: .string(StorageKeys.defaultThemeName), store: store, accountUserId: accountUserId),
            "mode": read(.mode, fallback: .string(ThemeMode.light.rawValue), store: store, accountUserId: accountUserId),
            "isDeluxe": read(.deluxe, fallback: .bool(false), store: store, accountUserId: accountUserId),
            "albumShape": read(.albumShape, fallback: .string(AlbumShape.standard.rawValue), store: store, accountUserId: accountUserId),
            "spaceLayout": read(.spaceLayout, fallback: .string(SpaceLayout.floating.rawValue), store: store, accountUserId: accountUserId),
            "introEnabled": read(.introEnabled, fallback: .bool(StorageKeys.defaultIntroEnabled), store: store, accountUserId: accountUserId),
            "introDuration": read(.introDuration, fallback: .number(Double(StorageKeys.defaultIntroDuration)), store: store, accountUserId: accountUserId),
            "appreciateDuration": read(.appreciateDuration, fallback: .number(Double(StorageKeys.defaultAppreciateDuration)), store: store, accountUserId: accountUserId),
            "appreciateCount": read(.appreciateCount, fallback: .number(Double(StorageKeys.defaultAppreciateCount)), store: store, accountUserId: accountUserId),
            "appreciateShowTitle": read(.appreciateShowTitle, fallback: .bool(StorageKeys.defaultAppreciateShowTitle), store: store, accountUserId: accountUserId),
            "backupIncludeWebdav": read(.backupIncludeWebdav, fallback: .bool(true), store: store, accountUserId: accountUserId),
        ]
        if includeWebdav {
            snapshot["webdav"] = .object([
                "url": .string(readString(.webdavUrl, fallback: "", store: store, accountUserId: accountUserId)),
                "user": .string(readString(.webdavUser, fallback: "", store: store, accountUserId: accountUserId)),
                "filename": .string(readString(.webdavFilename, fallback: WebDAVConfig.default.filename, store: store, accountUserId: accountUserId)),
                "proxy": .string(readString(.webdavProxy, fallback: WebDAVConfig.default.proxy, store: store, accountUserId: accountUserId)),
            ])
        }
        return .object(snapshot)
    }

    static func buildCurrentSnapshot(store: LocalStore, includeWebdav: Bool = true) -> JSONValue {
        buildSnapshot(store: store, accountUserId: store.currentAccountUserId(), includeWebdav: includeWebdav)
    }

    private static func countRawImages(_ albums: [JSONValue]) -> Int {
        albums.reduce(0) { total, album in
            guard let object = album.objectValue, let images = object["images"]?.arrayValue else { return total }
            return total + images.count
        }
    }

    private static func hasInvalidMediaCollections(_ albums: [JSONValue]) -> Bool {
        albums.contains { album in
            guard let object = album.objectValue else { return false }
            if let imagesValue = object["images"], imagesValue.arrayValue == nil { return true }
            guard let images = object["images"]?.arrayValue else { return false }
            return images.contains { image in
                guard let imageObject = image.objectValue else { return false }
                if let tags = imageObject["tags"], tags.arrayValue == nil { return true }
                return false
            }
        }
    }

    private static func normalizeAlbumsAndValidate(_ rawAlbums: [JSONValue]) -> Result<[Album], BackupError> {
        if hasInvalidMediaCollections(rawAlbums) { return .failure(.invalidMedia) }
        let albums = Normalization.normalizeAlbums(.array(rawAlbums))
        if albums.count < rawAlbums.count { return .failure(.invalidAlbums) }
        let normalizedImageCount = albums.reduce(0) { $0 + $1.images.count }
        if normalizedImageCount < countRawImages(rawAlbums) { return .failure(.invalidMedia) }
        return .success(albums)
    }

    private static func normalizeMode(_ raw: JSONValue?, current: String) -> String {
        if let value = raw?.stringValue, value == "light" || value == "dark" { return value }
        return current == "dark" ? "dark" : "light"
    }

    private static func normalizeAlbumShape(_ raw: JSONValue?, current: String) -> String {
        if let value = raw?.stringValue, value == "standard" || value == "square" { return value }
        return current == "square" ? "square" : "standard"
    }

    private static func normalizeSpaceLayout(_ raw: JSONValue?, current: String) -> String {
        if let value = raw?.stringValue, value == "float" || value == "grid" { return value }
        return current == "grid" ? "grid" : "float"
    }

    private static func normalizeGridSize(_ raw: JSONValue?, current: Int) -> Int {
        if let value = raw?.intValue, StorageKeys.gridSizes.contains(value) { return value }
        return StorageKeys.gridSizes.contains(current) ? current : StorageKeys.defaultGridSize
    }

    private static func normalizeText(_ raw: JSONValue?, current: String, fallback: String = "") -> String {
        if let value = raw?.stringValue { return value }
        return current.isEmpty ? fallback : current
    }

    private static func normalizeBool(_ raw: JSONValue?, current: Bool, fallback: Bool) -> Bool {
        raw?.boolValue ?? current
    }

    private static func clamp(_ value: Double, min: Int, max: Int) -> Int {
        Swift.min(max, Swift.max(min, Int(value.rounded())))
    }

    private static func normalizeIntroDuration(_ raw: JSONValue?, current: Int) -> Int {
        let value = raw?.numberValue.flatMap { $0.isFinite ? $0 : nil } ?? Double(current)
        return clamp(value, min: StorageKeys.introDurationMin, max: StorageKeys.introDurationMax)
    }

    private static func normalizeAppreciateDuration(_ raw: JSONValue?, current: Int) -> Int {
        let value = raw?.numberValue.flatMap { $0.isFinite ? $0 : nil } ?? Double(current)
        return clamp(value, min: StorageKeys.appreciateDurationMin, max: StorageKeys.appreciateDurationMax)
    }

    private static func normalizeAppreciateCount(_ raw: JSONValue?, current: Int) -> Int {
        let value = raw?.numberValue.flatMap { $0.isFinite ? $0 : nil } ?? Double(current)
        return clamp(value, min: StorageKeys.appreciateCountMin, max: StorageKeys.appreciateCountMax)
    }

    static func parsePayload(_ input: JSONValue) -> Result<ParsedBackup, BackupError> {
        if let rawAlbums = input.arrayValue {
            switch normalizeAlbumsAndValidate(rawAlbums) {
            case .failure(let error):
                return .failure(error)
            case .success(let albums):
                return .success(ParsedBackup(data: .object(["albums": Normalization.encode(albums)]), legacyAlbumsOnly: true))
            }
        }

        guard let record = input.objectValue, let rawAlbums = record["albums"]?.arrayValue else {
            return .failure(.invalidFormat)
        }

        let albums: [Album]
        switch normalizeAlbumsAndValidate(rawAlbums) {
        case .failure(let error):
            return .failure(error)
        case .success(let value):
            albums = value
        }

        var data: [String: JSONValue] = ["albums": Normalization.encode(albums)]

        if let rawFolders = record["folders"]?.arrayValue {
            let folders = Normalization.normalizeFolders(.array(rawFolders))
            if folders.count < rawFolders.count { return .failure(.invalidFolders) }
            data["folders"] = Normalization.encode(folders)
        }

        if let rawSpaces = record["spaces"]?.arrayValue {
            let spaces = Normalization.normalizeSpaces(.array(rawSpaces))
            if !rawSpaces.isEmpty && spaces.count < rawSpaces.count { return .failure(.invalidSpaces) }
            data["spaces"] = Normalization.encode(Normalization.mergeDefaultSpaces(spaces))
        }

        if let rawTrash = record["trash"]?.arrayValue {
            let trash = Normalization.normalizeTrash(.array(rawTrash))
            if !rawTrash.isEmpty && trash.count < rawTrash.count { return .failure(.invalidTrash) }
            data["trash"] = Normalization.encode(trash)
        }

        if let webdav = record["webdav"]?.objectValue {
            data["webdav"] = .object([
                "url": .string(webdav["url"]?.stringValue ?? ""),
                "user": .string(webdav["user"]?.stringValue ?? ""),
                "filename": .string(webdav["filename"]?.stringValue ?? WebDAVConfig.default.filename),
                "proxy": .string(webdav["proxy"]?.stringValue ?? WebDAVConfig.default.proxy),
            ])
        }

        if let profile = record["profile"]?.objectValue {
            data["profile"] = Normalization.encode(Normalization.normalizeProfile(.object(profile)))
        }

        if let rawLeveling = record["levelingData"]?.objectValue {
            let normalized = Normalization.normalizeLeveling(.object(rawLeveling))
            var partial = Normalization.encode(normalized).objectValue ?? [:]
            if rawLeveling["totalXp"] == nil { partial.removeValue(forKey: "totalXp") }
            if rawLeveling["checkInHistory"] == nil && rawLeveling["lastCheckInDate"] == nil {
                partial.removeValue(forKey: "checkInHistory")
            }
            if rawLeveling["lastLoginDate"] == nil { partial.removeValue(forKey: "lastLoginDate") }
            if rawLeveling["dailyXpGained"] == nil { partial.removeValue(forKey: "dailyXpGained") }
            if rawLeveling["xpHistory"] == nil { partial.removeValue(forKey: "xpHistory") }
            data["levelingData"] = .object(partial)
        }

        if let customFont = record["customFont"]?.stringValue { data["customFont"] = .string(customFont) }
        if let gridSize = record["gridSize"]?.intValue, StorageKeys.gridSizes.contains(gridSize) {
            data["gridSize"] = .number(Double(gridSize))
        }
        if let themeName = record["themeName"]?.stringValue { data["themeName"] = .string(themeName) }
        if let mode = record["mode"]?.stringValue, mode == "light" || mode == "dark" { data["mode"] = .string(mode) }
        if let isDeluxe = record["isDeluxe"]?.boolValue { data["isDeluxe"] = .bool(isDeluxe) }
        if let albumShape = record["albumShape"]?.stringValue, albumShape == "standard" || albumShape == "square" {
            data["albumShape"] = .string(albumShape)
        }
        if let spaceLayout = record["spaceLayout"]?.stringValue, spaceLayout == "float" || spaceLayout == "grid" {
            data["spaceLayout"] = .string(spaceLayout)
        }
        if let introEnabled = record["introEnabled"]?.boolValue { data["introEnabled"] = .bool(introEnabled) }
        if let introDuration = record["introDuration"]?.numberValue, introDuration.isFinite {
            data["introDuration"] = .number(Double(normalizeIntroDuration(.number(introDuration), current: StorageKeys.defaultIntroDuration)))
        }
        if let appreciateDuration = record["appreciateDuration"]?.numberValue, appreciateDuration.isFinite {
            data["appreciateDuration"] = .number(Double(normalizeAppreciateDuration(.number(appreciateDuration), current: StorageKeys.defaultAppreciateDuration)))
        }
        if let appreciateCount = record["appreciateCount"]?.numberValue, appreciateCount.isFinite {
            data["appreciateCount"] = .number(Double(normalizeAppreciateCount(.number(appreciateCount), current: StorageKeys.defaultAppreciateCount)))
        }
        if let appreciateShowTitle = record["appreciateShowTitle"]?.boolValue { data["appreciateShowTitle"] = .bool(appreciateShowTitle) }
        if let backupIncludeWebdav = record["backupIncludeWebdav"]?.boolValue { data["backupIncludeWebdav"] = .bool(backupIncludeWebdav) }

        return .success(ParsedBackup(data: .object(data), legacyAlbumsOnly: false))
    }

    static func applySnapshot(_ snapshot: JSONValue, store: LocalStore) {
        guard let object = snapshot.objectValue else { return }

        if let raw = object["albums"] {
            store.setValue(Normalization.encode(Normalization.normalizeAlbums(raw)), for: .albums)
        }
        if let raw = object["folders"] {
            store.setValue(Normalization.encode(Normalization.normalizeFolders(raw)), for: .folders)
        }
        if let raw = object["spaces"] {
            store.setValue(Normalization.encode(Normalization.mergeDefaultSpaces(Normalization.normalizeSpaces(raw))), for: .spaces)
        }
        if let raw = object["trash"] {
            store.setValue(Normalization.encode(Normalization.normalizeTrash(raw)), for: .trash)
        }
        if let raw = object["profile"] {
            let current = store.decode(UserProfile.self, for: .profile) ?? .default
            store.setValue(Normalization.encode(Normalization.normalizeProfile(raw, fallback: current)), for: .profile)
        }
        if let raw = object["customFont"] {
            let current = store.value(for: .font)?.stringValue ?? ""
            store.setValue(.string(normalizeText(raw, current: current)), for: .font)
        }
        if let raw = object["gridSize"] {
            let current = store.value(for: .gridSize)?.intValue ?? StorageKeys.defaultGridSize
            store.setValue(.number(Double(normalizeGridSize(raw, current: current))), for: .gridSize)
        }
        if let raw = object["levelingData"] {
            let current = store.decode(LevelingData.self, for: .leveling) ?? .default
            store.setValue(Normalization.encode(Normalization.normalizeLeveling(raw, fallback: current)), for: .leveling)
        }
        if let raw = object["themeName"] {
            let current = store.value(for: .themeName)?.stringValue ?? StorageKeys.defaultThemeName
            store.setValue(.string(normalizeText(raw, current: current, fallback: StorageKeys.defaultThemeName)), for: .themeName)
        }
        if let raw = object["mode"] {
            let current = store.value(for: .mode)?.stringValue ?? "light"
            store.setValue(.string(normalizeMode(raw, current: current)), for: .mode)
        }
        if let raw = object["isDeluxe"] {
            let current = store.value(for: .deluxe)?.boolValue ?? false
            store.setValue(.bool(normalizeBool(raw, current: current, fallback: false)), for: .deluxe)
        }
        if let raw = object["albumShape"] {
            let current = store.value(for: .albumShape)?.stringValue ?? AlbumShape.standard.rawValue
            store.setValue(.string(normalizeAlbumShape(raw, current: current)), for: .albumShape)
        }
        if let raw = object["spaceLayout"] {
            let current = store.value(for: .spaceLayout)?.stringValue ?? SpaceLayout.floating.rawValue
            store.setValue(.string(normalizeSpaceLayout(raw, current: current)), for: .spaceLayout)
        }
        if let raw = object["introEnabled"] {
            let current = store.value(for: .introEnabled)?.boolValue ?? StorageKeys.defaultIntroEnabled
            store.setValue(.bool(normalizeBool(raw, current: current, fallback: StorageKeys.defaultIntroEnabled)), for: .introEnabled)
        }
        if let raw = object["introDuration"] {
            let current = store.value(for: .introDuration)?.intValue ?? StorageKeys.defaultIntroDuration
            store.setValue(.number(Double(normalizeIntroDuration(raw, current: current))), for: .introDuration)
        }
        if let raw = object["appreciateDuration"] {
            let current = store.value(for: .appreciateDuration)?.intValue ?? StorageKeys.defaultAppreciateDuration
            store.setValue(.number(Double(normalizeAppreciateDuration(raw, current: current))), for: .appreciateDuration)
        }
        if let raw = object["appreciateCount"] {
            let current = store.value(for: .appreciateCount)?.intValue ?? StorageKeys.defaultAppreciateCount
            store.setValue(.number(Double(normalizeAppreciateCount(raw, current: current))), for: .appreciateCount)
        }
        if let raw = object["appreciateShowTitle"] {
            let current = store.value(for: .appreciateShowTitle)?.boolValue ?? StorageKeys.defaultAppreciateShowTitle
            store.setValue(.bool(normalizeBool(raw, current: current, fallback: StorageKeys.defaultAppreciateShowTitle)), for: .appreciateShowTitle)
        }
        if let raw = object["backupIncludeWebdav"] {
            let current = store.value(for: .backupIncludeWebdav)?.boolValue ?? true
            store.setValue(.bool(normalizeBool(raw, current: current, fallback: true)), for: .backupIncludeWebdav)
        }
        if let raw = object["webdav"]?.objectValue {
            let currentUrl = store.value(for: .webdavUrl)?.stringValue ?? ""
            let currentUser = store.value(for: .webdavUser)?.stringValue ?? ""
            let currentFilename = store.value(for: .webdavFilename)?.stringValue ?? WebDAVConfig.default.filename
            let currentProxy = store.value(for: .webdavProxy)?.stringValue ?? WebDAVConfig.default.proxy
            store.setValue(.string(raw["url"]?.stringValue ?? currentUrl), for: .webdavUrl)
            store.setValue(.string(raw["user"]?.stringValue ?? currentUser), for: .webdavUser)
            store.setValue(.string(raw["filename"]?.stringValue ?? currentFilename), for: .webdavFilename)
            store.setValue(.string(raw["proxy"]?.stringValue ?? currentProxy), for: .webdavProxy)
        }
    }

    static func hasLocalLibraryData(store: LocalStore, accountUserId: String?) -> Bool {
        let current = buildSnapshot(store: store, accountUserId: accountUserId)
        let defaults = buildSnapshot(store: LocalStore(fileURL: nil), accountUserId: nil)
        guard let currentObject = current.objectValue, let defaultObject = defaults.objectValue else { return false }
        for key in defaultObject.keys where key != "version" && key != "exportedAt" {
            if currentObject[key]?.canonicalString != defaultObject[key]?.canonicalString {
                return true
            }
        }
        return false
    }

    static func hasLocalLibraryData(store: LocalStore) -> Bool {
        hasLocalLibraryData(store: store, accountUserId: store.currentAccountUserId())
    }

    static func hasLocalDataForAccount(userId: String, store: LocalStore) -> Bool {
        hasLocalLibraryData(store: store, accountUserId: userId)
    }

    static func snapshotsEqual(_ left: JSONValue?, _ right: JSONValue?) -> Bool {
        guard let left, let right,
              case .success(let leftParsed) = parsePayload(left),
              case .success(let rightParsed) = parsePayload(right) else { return false }
        return leftParsed.data.canonicalString == rightParsed.data.canonicalString
    }

    static func snapshotsEqualExceptLeveling(_ left: JSONValue?, _ right: JSONValue?) -> Bool {
        guard let left, let right,
              case .success(let leftParsed) = parsePayload(left),
              case .success(let rightParsed) = parsePayload(right) else { return false }
        let leftWithout = leftParsed.data.removing("levelingData").canonicalString
        let rightWithout = rightParsed.data.removing("levelingData").canonicalString
        return leftWithout == rightWithout
    }

    static func saveLocalBackup(store: LocalStore) {
        store.setValue(buildCurrentSnapshot(store: store, includeWebdav: true), for: .localBackup)
    }

    static func readLocalLeveling(store: LocalStore) -> LevelingData? {
        store.decode(LevelingData.self, for: .leveling)
    }

    static func writeLocalLeveling(_ leveling: LevelingData, store: LocalStore) {
        store.setEncoded(leveling, for: .leveling)
    }

    static func migrateLegacyAccountThemeKeys(store: LocalStore, userId: String) {
        let keys = StorageKeys.themeKeys(userId: userId)
        guard let raw = store.rawValue(forKey: keys.mode) else { return }
        guard let value = raw.stringValue else { return }
        if value == "light" || value == "dark" { return }
        if store.rawValue(forKey: keys.themeName) == nil {
            store.setRawValue(.string(value), forKey: keys.themeName)
        }
        store.removeValue(forKey: keys.mode)
    }

    static func resolveInitialIdentity(store: LocalStore, keychain: KeychainStore) -> StoredIdentity {
        if let storedValue = store.rawValue(forKey: StorageKeys.base[.identity]!),
           let identity = try? store.decode(StoredIdentity.self, from: storedValue),
           identity.kind == "guest" || (identity.kind == "account" && identity.userId != nil) {
            if identity.kind == "account", let userId = identity.userId {
                migrateLegacyAccountThemeKeys(store: store, userId: userId)
            }
            return identity
        }

        if let auth = keychain.loadAuth() {
            let userId = auth.user.id
            let safeId = StorageKeys.sanitizeUserId(userId)
            for name in StorageKeyName.allCases where !StorageKeys.globalKeyNames.contains(name) {
                guard let baseKey = StorageKeys.base[name], let source = store.rawValue(forKey: baseKey) else { continue }
                let targetKey = StorageKeys.toAccountKey(baseKey: baseKey, safeUserId: safeId)
                if store.rawValue(forKey: targetKey) == nil {
                    store.setRawValue(source, forKey: targetKey)
                }
                store.removeValue(forKey: baseKey)
            }
            migrateLegacyAccountThemeKeys(store: store, userId: userId)
            let username = auth.user.username.isEmpty ? "账号" : auth.user.username
            addRegistryEntry(store: store, userId: userId, username: username)
            keychain.saveSession(auth)
            let identity = StoredIdentity(kind: "account", userId: userId, username: username, onboarded: true)
            store.writeIdentity(identity)
            return identity
        }

        let legacyAlbums = store.rawValue(forKey: StorageKeys.base[.albums]!)
        let legacyFolders = store.rawValue(forKey: StorageKeys.base[.folders]!)
        if legacyAlbums != nil || legacyFolders != nil {
            let identity = StoredIdentity.guestOnboarded
            store.writeIdentity(identity)
            return identity
        }

        return .guestUnonboarded
    }

    static func addRegistryEntry(store: LocalStore, userId: String, username: String) {
        var accounts = readRememberedAccounts(store: store)
        if accounts.contains(where: { $0.userId == userId }) { return }
        accounts.append(RememberedAccount(userId: userId, username: username))
        writeRememberedAccounts(accounts, store: store)
    }

    static func readRememberedAccounts(store: LocalStore) -> [RememberedAccount] {
        guard let value = store.rawValue(forKey: StorageKeys.base[.accountRegistry]!),
              let object = value.objectValue,
              let array = object["accounts"]?.arrayValue else { return [] }
        return array.compactMap { item in
            guard let itemObject = item.objectValue,
                  let userId = itemObject["userId"]?.stringValue,
                  let username = itemObject["username"]?.stringValue else { return nil }
            return RememberedAccount(userId: userId, username: username)
        }
    }

    static func writeRememberedAccounts(_ accounts: [RememberedAccount], store: LocalStore) {
        store.setRawValue(.object(["accounts": Normalization.encode(accounts)]), forKey: StorageKeys.base[.accountRegistry]!)
    }
}
