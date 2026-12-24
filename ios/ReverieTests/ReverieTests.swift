import XCTest
@testable import Reverie

@MainActor
final class ReverieTests: XCTestCase {
    func testAccountThemeKeysAreDistinct() {
        let keys = StorageKeyName.allCases.map { StorageKeys.key(for: $0, accountUserId: "u1") }
        XCTAssertEqual(Set(keys).count, keys.count)
        XCTAssertEqual(StorageKeys.key(for: .themeName, accountUserId: "u1"), "gallery-a-u1-theme-name")
        XCTAssertEqual(StorageKeys.key(for: .mode, accountUserId: "u1"), "gallery-a-u1-theme")
    }

    func testParseRejectsNonArrayImagesAndTags() {
        let badImages = JSONValue.object([
            "albums": .array([
                .object(["name": .string("x"), "images": .string("not-an-array")])
            ])
        ])
        if case .success = BackupCodec.parsePayload(badImages) {
            XCTFail("Expected non-array images to be rejected")
        }

        let badTags = JSONValue.object([
            "albums": .array([
                .object([
                    "name": .string("x"),
                    "images": .array([
                        .object(["url": .string("https://example.com/a.jpg"), "tags": .string("bad")])
                    ])
                ])
            ])
        ])
        if case .success = BackupCodec.parsePayload(badTags) {
            XCTFail("Expected non-array tags to be rejected")
        }
    }

    func testNormalizeLevelingPreservesFallbackHistory() {
        let fallback = LevelingData(
            totalXp: 120,
            checkInHistory: ["2026-12-24"],
            lastLoginDate: "2026-12-24",
            dailyXpGained: 30,
            xpHistory: [XpHistoryEntry(timestamp: "2026-12-24T00:00:00.000Z", reason: "签到", amount: 10)]
        )
        let normalized = Normalization.normalizeLeveling(.object(["totalXp": .number(100)]), fallback: fallback)
        XCTAssertEqual(normalized.totalXp, 100)
        XCTAssertEqual(normalized.lastLoginDate, "2026-12-24")
        XCTAssertEqual(normalized.xpHistory, fallback.xpHistory)
        XCTAssertEqual(normalized.checkInHistory, fallback.checkInHistory)
    }

    func testHasLocalDataForAccountDetectsProfileOnly() {
        let store = LocalStore(fileURL: nil)
        XCTAssertFalse(BackupCodec.hasLocalDataForAccount(userId: "u1", store: store))
        let profile = UserProfile(name: "Alice", signature: "hi", avatarUrl: "/a.png", id: "u1")
        store.setValue(Normalization.encode(profile), for: .profile, accountUserId: "u1")
        XCTAssertTrue(BackupCodec.hasLocalDataForAccount(userId: "u1", store: store))
    }

    func testEnsureAccountSyncMetaFixesZeroCleanMeta() {
        let store = LocalStore(fileURL: nil)
        let profile = UserProfile(name: "Alice", signature: "hi", avatarUrl: "/a.png", id: "u1")
        store.setValue(Normalization.encode(profile), for: .profile, accountUserId: "u1")
        CloudSupport.saveSyncMeta(SyncMeta(userId: "u1", baseRevision: 0, dirty: false, lastSyncedAt: nil), userId: "u1", store: store)

        let manager = AccountManager(store: store, keychain: KeychainStore())
        manager.ensureAccountSyncMeta(userId: "u1")

        let meta = CloudSupport.loadSyncMeta(userId: "u1", store: store)
        XCTAssertEqual(meta?.userId, "u1")
        XCTAssertEqual(meta?.baseRevision, 0)
        XCTAssertEqual(meta?.dirty, true)
    }

    func testLevelingMaxLevelClampsProgress() {
        let result = Leveling.calculateLevel(100000)
        XCTAssertEqual(result.level, 50)
        XCTAssertTrue(result.isMaxLevel)
        XCTAssertLessThanOrEqual(result.progress, result.xpForNext)
    }

    func testResolveSyncBaselineAndPostPush() {
        let baseline = CloudSupport.resolveSyncBaseline(meta: SyncMeta(userId: "u1", baseRevision: 5, dirty: false, lastSyncedAt: nil), userId: "u1", hasLocalData: false)
        XCTAssertTrue(baseline.sameUser)
        XCTAssertEqual(baseline.baseRevision, 5)
        XCTAssertFalse(baseline.dirty)

        let fresh = CloudSupport.resolveSyncBaseline(meta: nil, userId: "u1", hasLocalData: true)
        XCTAssertFalse(fresh.sameUser)
        XCTAssertEqual(fresh.baseRevision, 0)
        XCTAssertTrue(fresh.dirty)

        let dirtyMeta = CloudSupport.buildPostPushSyncMeta(userId: "u1", revision: 6, pushedVersion: 1, currentVersion: 2, syncedAt: "2026-12-24T00:00:00.000Z")
        XCTAssertEqual(dirtyMeta.baseRevision, 6)
        XCTAssertTrue(dirtyMeta.dirty)

        let cleanMeta = CloudSupport.buildPostPushSyncMeta(userId: "u1", revision: 6, pushedVersion: 2, currentVersion: 2, syncedAt: "2026-12-24T00:00:00.000Z")
        XCTAssertFalse(cleanMeta.dirty)
    }

    func testSnapshotsEqualIgnoresExportedAtAndLevelingMerge() {
        let store = LocalStore(fileURL: nil)
        let snapshot = BackupCodec.buildCurrentSnapshot(store: store)
        var other = snapshot
        other = other.setting("exportedAt", to: .string("2030-01-01T00:00:00.000Z"))
        XCTAssertTrue(BackupCodec.snapshotsEqual(snapshot, other))

        let left = LevelingData(totalXp: 100, checkInHistory: ["2026-12-24"], lastLoginDate: "2026-12-24", dailyXpGained: 20, xpHistory: [])
        let right = LevelingData(totalXp: 150, checkInHistory: ["2026-12-23"], lastLoginDate: "2026-12-23", dailyXpGained: 10, xpHistory: [])
        let merged = Leveling.merge(left, right)
        XCTAssertEqual(merged.totalXp, 150)
        XCTAssertEqual(merged.checkInHistory, ["2026-12-23", "2026-12-24"])
        XCTAssertEqual(merged.lastLoginDate, "2026-12-24")
        XCTAssertEqual(merged.dailyXpGained, 20)
    }
}
