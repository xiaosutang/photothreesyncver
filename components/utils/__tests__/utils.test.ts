import { describe, expect, it, vi } from 'vitest';
import type { Album, Image, LevelingData, TrashEntry } from '../../../types';
import { toLocalDateKey } from '../date';
import { reorderAlbumByDrop } from '../albumOrder';
import { copyTextToClipboard } from '../clipboard';
import { normalizeAlbums, normalizeImage, normalizeLeveling, normalizeSpaces, normalizeTrash } from '../dataValidation';
import { applyMediaFilters, defaultMediaFilter } from '../mediaFilter';
import { calculateLevel, mergeLeveling } from '../leveling';
import { calculateCheckinStreaks } from '../streaks';
import { DEFAULT_SPACES, mergeDefaultSpaces } from '../spaces';
import { getTrashRemainingDays, purgeExpiredTrash } from '../trash';
import { getAccountSyncMetaKey, getAccountThemeStorageKeys, migrateLegacyAccountThemeKeys } from '../backup';
import { parseDateInput } from '../date';
import { buildPostPushSyncMeta, hasPendingLocalChange, resolveSyncBaseline, type SyncMeta } from '../cloud';
import { isPrivateHost, matchesAllowedHost, validateProxyTarget } from '../../../api/proxy';

const formatLocal = (date: Date): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

describe('date utils', () => {
    it('formats a local date instead of a UTC date', () => {
        expect(toLocalDateKey(new Date(2026, 11, 9, 1, 30))).toBe('2026-12-09');
    });
});

describe('data validation', () => {
    it('repairs albums and images with defaults', () => {
        const albums = normalizeAlbums([
            {
                name: '旅行',
                images: [{ url: 'https://example.com/a.jpg', tags: [' 海边 ', ''] }],
            },
        ]);

        expect(albums).toHaveLength(1);
        expect(albums[0].id).toBeTruthy();
        expect(albums[0].images).toHaveLength(1);
        expect(albums[0].images[0].mediaType).toBe('image');
        expect(albums[0].images[0].tags).toEqual(['海边']);
    });

    it('drops images without a URL instead of keeping broken entries', () => {
        const albums = normalizeAlbums([{ name: '空', images: [{ title: 'no url' }] }]);
        expect(albums[0].images).toHaveLength(0);
    });

    it('migrates the legacy check-in date field', () => {
        const fallback: LevelingData = {
            totalXp: 0,
            checkInHistory: [],
            lastLoginDate: null,
            dailyXpGained: 0,
            xpHistory: [],
        };
        const leveling = normalizeLeveling({ totalXp: 12, lastCheckInDate: '2026-12-08' }, fallback);

        expect(leveling.totalXp).toBe(12);
        expect(leveling.checkInHistory).toEqual(['2026-12-08']);
    });

    it('keeps fallback history and login date for partial leveling payloads', () => {
        const fallback: LevelingData = {
            totalXp: 20,
            checkInHistory: ['2026-12-08'],
            lastLoginDate: '2026-12-08',
            dailyXpGained: 10,
            xpHistory: [{ timestamp: '2026-12-08T00:00:00.000Z', reason: '每日签到', amount: 5 }],
        };
        const leveling = normalizeLeveling({ totalXp: 100 }, fallback);
        expect(leveling.totalXp).toBe(100);
        expect(leveling.lastLoginDate).toBe('2026-12-08');
        expect(leveling.xpHistory).toEqual(fallback.xpHistory);
        expect(leveling.checkInHistory).toEqual(['2026-12-08']);
    });

    it('returns safe empty collections for non-array or invalid entries', () => {
        expect(normalizeAlbums('not-an-array')).toEqual([]);
        expect(normalizeAlbums([null])).toEqual([]);
        const albums = normalizeAlbums([{ id: 'a', name: 'x', images: [null, { title: 'no url' }] }]);
        expect(albums).toHaveLength(1);
        expect(albums[0].images).toEqual([]);
        expect(normalizeSpaces({ bad: true })).toEqual([]);
    });
});

describe('account theme storage keys', () => {
    it('maps theme name and light/dark mode to distinct account keys', () => {
        const keys = getAccountThemeStorageKeys('user/with spaces');
        expect(keys.themeName).toBe('gallery-a-user_with_spaces-theme-name');
        expect(keys.mode).toBe('gallery-a-user_with_spaces-theme');
        expect(keys.themeName).not.toBe(keys.mode);
    });

    it('moves a legacy theme name out of the mode key and keeps a valid mode untouched', () => {
        const map = new Map<string, string>();
        const storage: Storage = {
            get length() { return map.size; },
            clear: () => map.clear(),
            getItem: (key: string) => map.has(key) ? map.get(key)! : null,
            key: (index: number) => Array.from(map.keys())[index] ?? null,
            removeItem: (key: string) => { map.delete(key); },
            setItem: (key: string, value: string) => { map.set(key, String(value)); },
        };

        storage.setItem('gallery-a-u1-theme', JSON.stringify('薄荷'));
        migrateLegacyAccountThemeKeys(storage, 'u1');
        expect(storage.getItem('gallery-a-u1-theme-name')).toBe(JSON.stringify('薄荷'));
        expect(storage.getItem('gallery-a-u1-theme')).toBeNull();

        storage.setItem('gallery-a-u2-theme', JSON.stringify('dark'));
        migrateLegacyAccountThemeKeys(storage, 'u2');
        expect(storage.getItem('gallery-a-u2-theme')).toBe(JSON.stringify('dark'));
        expect(storage.getItem('gallery-a-u2-theme-name')).toBeNull();

        storage.setItem('gallery-a-u3-theme-name', JSON.stringify('默认'));
        storage.setItem('gallery-a-u3-theme', JSON.stringify('薄荷'));
        migrateLegacyAccountThemeKeys(storage, 'u3');
        expect(storage.getItem('gallery-a-u3-theme-name')).toBe(JSON.stringify('默认'));
        expect(storage.getItem('gallery-a-u3-theme')).toBeNull();
    });
});

describe('media filters', () => {
    const images: Image[] = [
        {
            id: 'image-1',
            url: 'https://example.com/a.jpg',
            title: '海边',
            description: '',
            dateAdded: new Date(2026, 11, 9, 1, 30).toISOString(),
            tags: ['Fun'],
        },
        {
            id: 'image-2',
            url: 'https://example.com/b.mp4',
            title: '视频',
            description: '',
            dateAdded: new Date(2026, 11, 10, 12, 0).toISOString(),
            mediaType: 'video',
            tags: ['work'],
        },
        {
            id: 'image-3',
            url: 'https://example.com/c.jpg',
            title: '又开心又工作',
            description: '',
            dateAdded: new Date(2026, 11, 11, 12, 0).toISOString(),
            tags: ['Fun', 'work'],
        },
    ];

    it('filters by media type', () => {
        expect(applyMediaFilters(images, { ...defaultMediaFilter, type: 'video' })).toHaveLength(1);
    });

    it('filters by a single legacy tag case-insensitively', () => {
        expect(applyMediaFilters(images, { ...defaultMediaFilter, selectedTag: 'fun' }).map(img => img.id))
            .toEqual(['image-1', 'image-3']);
    });

    it('requires every selected tag (AND)', () => {
        expect(applyMediaFilters(images, { ...defaultMediaFilter, selectedTags: ['fun', 'work'] }).map(img => img.id))
            .toEqual(['image-3']);
    });

    it('treats an empty selectedTags list as no tag filter', () => {
        expect(applyMediaFilters(images, { ...defaultMediaFilter, selectedTags: [] })).toHaveLength(3);
    });

    it('filters by local single date', () => {
        expect(applyMediaFilters(images, { ...defaultMediaFilter, dateMode: 'single', dateSingle: '2026-12-09' })).toHaveLength(1);
    });
});

describe('leveling', () => {
    it('reaches level 2 at 10 XP', () => {
        expect(calculateLevel(0).level).toBe(1);
        expect(calculateLevel(10).level).toBe(2);
        expect(calculateLevel(0).isMaxLevel).toBe(false);
    });

    it('caps level 50 progress at the next-level requirement', () => {
        const max = calculateLevel(100000);
        expect(max.level).toBe(50);
        expect(max.isMaxLevel).toBe(true);
        expect(max.progress).toBeLessThanOrEqual(max.xpForNext);
    });

    it('merges leveling without lowering XP and unions histories', () => {
        const local: LevelingData = {
            totalXp: 10,
            checkInHistory: ['2026-12-23'],
            lastLoginDate: '2026-12-23',
            dailyXpGained: 10,
            xpHistory: [{ timestamp: '2026-12-23T01:00:00.000Z', reason: '每日登录', amount: 10 }],
        };
        const cloud: LevelingData = {
            totalXp: 4015,
            checkInHistory: ['2026-12-22'],
            lastLoginDate: '2026-12-22',
            dailyXpGained: 50,
            xpHistory: [{ timestamp: '2026-12-22T01:00:00.000Z', reason: '上传图片', amount: 2 }],
        };
        const merged = mergeLeveling(local, cloud);
        expect(merged.totalXp).toBe(4015);
        expect(merged.checkInHistory).toEqual(['2026-12-22', '2026-12-23']);
        expect(merged.lastLoginDate).toBe('2026-12-23');
        expect(merged.dailyXpGained).toBe(10);
        expect(merged.xpHistory).toHaveLength(2);
    });
});

describe('check-in streaks', () => {
    it('counts consecutive days ending today', () => {
        const today = new Date();
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);

        const result = calculateCheckinStreaks([formatLocal(today), formatLocal(yesterday)]);
        expect(result.total).toBe(2);
        expect(result.consecutive).toBe(2);
    });
});

describe('account sync metadata', () => {
    it('builds the target account sync meta key and sanitizes user ids', () => {
        expect(getAccountSyncMetaKey('11111111-1111-1111-1111-111111111111'))
            .toBe('gallery-a-11111111-1111-1111-1111-111111111111-sync-meta');
        expect(getAccountSyncMetaKey('user/with spaces')).toBe('gallery-a-user_with_spaces-sync-meta');
    });

    it('treats missing or foreign sync meta as dirty when local data exists', () => {
        const ownMeta: SyncMeta = {
            userId: 'user-a',
            baseRevision: 5,
            dirty: false,
            lastSyncedAt: '2026-12-23T00:00:00.000Z',
        };

        expect(resolveSyncBaseline(null, 'user-a', true)).toEqual({
            sameUser: false,
            baseRevision: 0,
            dirty: true,
        });
        expect(resolveSyncBaseline({ ...ownMeta, userId: 'user-b' }, 'user-a', true)).toEqual({
            sameUser: false,
            baseRevision: 0,
            dirty: true,
        });
        expect(resolveSyncBaseline({ ...ownMeta, userId: 'user-b' }, 'user-a', false)).toEqual({
            sameUser: false,
            baseRevision: 0,
            dirty: false,
        });
        expect(resolveSyncBaseline(ownMeta, 'user-a', true)).toEqual({
            sameUser: true,
            baseRevision: 5,
            dirty: false,
        });
    });

    it('keeps dirty when local data changes while a push or check is in flight', () => {
        expect(buildPostPushSyncMeta('user-a', 6, 3, 3, '2026-12-24T00:00:00.000Z').dirty).toBe(false);
        expect(buildPostPushSyncMeta('user-a', 6, 3, 4, '2026-12-24T00:00:00.000Z').dirty).toBe(true);
        expect(hasPendingLocalChange(false, 3, 3)).toBe(false);
        expect(hasPendingLocalChange(false, 3, 4)).toBe(true);
        expect(hasPendingLocalChange(true, 3, 3)).toBe(true);
    });
});

describe('date input parsing', () => {
    it('rejects rolled-over invalid dates and normalizes valid formats', () => {
        expect(parseDateInput('2026-02-31')).toBeNull();
        expect(parseDateInput('2026-13-01')).toBeNull();
        expect(parseDateInput('2026-02-28')).toBe('2026-02-28');
        expect(parseDateInput('2026/2/8')).toBe('2026-02-08');
        expect(parseDateInput('2026年4月15日')).toBe('2026-04-15');
        expect(parseDateInput('not a date')).toBeNull();
    });
});

describe('proxy host guard', () => {
    it('does not treat normal fc/fd domains as private', () => {
        expect(isPrivateHost('fc2.com')).toBe(false);
        expect(isPrivateHost('fd.example.com')).toBe(false);
    });

    it('blocks localhost, private IPv4 and private IPv6', () => {
        expect(isPrivateHost('localhost')).toBe(true);
        expect(isPrivateHost('127.0.0.1')).toBe(true);
        expect(isPrivateHost('10.0.0.5')).toBe(true);
        expect(isPrivateHost('172.20.1.1')).toBe(true);
        expect(isPrivateHost('192.168.1.1')).toBe(true);
        expect(isPrivateHost('::1')).toBe(true);
        expect(isPrivateHost('[::1]')).toBe(true);
        expect(isPrivateHost('fd00::1')).toBe(true);
        expect(isPrivateHost('fe80::1')).toBe(true);
        expect(isPrivateHost('fec0::1')).toBe(true);
        expect(isPrivateHost('ff02::1')).toBe(true);
        expect(isPrivateHost('8.8.8.8')).toBe(false);
    });

    it('matches exact hosts and wildcard subdomains after normalization', () => {
        expect(matchesAllowedHost('dav.jianguoyun.com', ['dav.jianguoyun.com'])).toBe(true);
        expect(matchesAllowedHost('a.example.com', ['*.example.com'])).toBe(true);
        expect(matchesAllowedHost('example.com', ['*.example.com'])).toBe(false);
        expect(matchesAllowedHost('[::1]', ['::1'])).toBe(true);
    });

    it('validates redirect targets with the same host and private-network rules', () => {
        expect(validateProxyTarget(new URL('https://dav.jianguoyun.com/dav/a.json'), ['dav.jianguoyun.com'])).toBeNull();
        expect(validateProxyTarget(new URL('http://127.0.0.1/admin'), [])).toEqual({
            status: 403,
            message: 'Private or local targets are not allowed.',
        });
        expect(validateProxyTarget(new URL('http://127.0.0.1/admin'), ['dav.jianguoyun.com'])).toEqual({
            status: 403,
            message: 'Target host is not allowed.',
        });
        expect(validateProxyTarget(new URL('https://evil.example.com/'), ['dav.jianguoyun.com'])).toEqual({
            status: 403,
            message: 'Target host is not allowed.',
        });
        expect(validateProxyTarget(new URL('ftp://dav.jianguoyun.com/'), ['dav.jianguoyun.com'])).toEqual({
            status: 400,
            message: 'Only http and https targets are allowed.',
        });
        expect(validateProxyTarget(new URL('https://example.com/'), [])).toEqual({
            status: 403,
            message: 'Proxy allowlist is not configured.',
        });
    });
});

describe('trash', () => {
    const now = new Date('2026-12-09T12:00:00.000Z').getTime();
    const day = 24 * 60 * 60 * 1000;
    const makeImageEntry = (id: string, deletedAt: string): TrashEntry => ({
        id,
        type: 'image',
        deletedAt,
        albumId: 'album-1',
        albumName: '相册',
        image: {
            id: `image-${id}`,
            url: 'https://example.com/a.jpg',
            title: '',
            description: '',
            dateAdded: new Date(now).toISOString(),
        },
    });

    it('purges entries older than 30 days and keeps recent ones', () => {
        const oldEntry = makeImageEntry('old', new Date(now - 31 * day).toISOString());
        const recentEntry = makeImageEntry('recent', new Date(now - 10 * day).toISOString());

        const result = purgeExpiredTrash([oldEntry, recentEntry], now);

        expect(result.removed).toBe(1);
        expect(result.trash.map(entry => entry.id)).toEqual(['recent']);
        expect(getTrashRemainingDays(recentEntry, now)).toBe(20);
    });

    it('normalizes album and image trash entries and drops invalid ones', () => {
        const entries = normalizeTrash([
            {
                id: 't-album',
                type: 'album',
                deletedAt: '2026-12-01T00:00:00.000Z',
                album: { name: '旅行', images: [{ url: 'https://example.com/a.jpg' }] },
            },
            {
                id: 't-image',
                type: 'image',
                deletedAt: '2026-12-02T00:00:00.000Z',
                albumId: 'album-1',
                albumName: '旅行',
                image: { url: 'https://example.com/b.jpg', tags: ['开心'] },
            },
            { id: 'bad', type: 'unknown' },
        ]);

        expect(entries).toHaveLength(2);
        expect(entries[0].type).toBe('album');
        expect(entries[1].type).toBe('image');
    });
});

describe('spaces', () => {
    it('normalizes and deduplicates space ids on images', () => {
        const image = normalizeImage({
            url: 'https://example.com/a.jpg',
            spaceIds: ['space-cp', ' space-cp ', '', 'space-scenes'],
        }, 0);
        expect(image?.spaceIds).toEqual(['space-cp', 'space-scenes']);
    });

    it('normalizes custom spaces and merges the six system spaces', () => {
        const custom = normalizeSpaces([{
            id: 'space-custom',
            name: '自定义',
            description: '测试',
            accent: '#123456',
        }]);
        const merged = mergeDefaultSpaces(custom);
        expect(merged).toHaveLength(DEFAULT_SPACES.length + 1);
        expect(merged.find(space => space.id === 'space-custom')?.name).toBe('自定义');
        expect(merged.find(space => space.id === 'space-favorites')?.isSystem).toBe(true);
    });
});

describe('album ordering', () => {
    const makeAlbum = (id: string): Album => ({
        id,
        name: id,
        description: '',
        images: [],
        createdAt: '2026-01-01T00:00:00.000Z',
    });

    it('inserts the dragged album immediately before the drop target in both directions', () => {
        const albums = [makeAlbum('A'), makeAlbum('B'), makeAlbum('C')];
        expect(reorderAlbumByDrop(albums, 'A', 'C').map(album => album.id)).toEqual(['B', 'A', 'C']);
        expect(reorderAlbumByDrop(albums, 'C', 'A').map(album => album.id)).toEqual(['C', 'A', 'B']);
        expect(reorderAlbumByDrop(albums, 'B', 'B')).toBe(albums);
    });
});

describe('clipboard helper', () => {
    it('uses navigator.clipboard when available', async () => {
        const writeText = vi.fn(async () => undefined);
        vi.stubGlobal('navigator', { clipboard: { writeText } });
        await expect(copyTextToClipboard('hello')).resolves.toBe(true);
        expect(writeText).toHaveBeenCalledWith('hello');
        vi.unstubAllGlobals();
    });

    it('returns false instead of throwing when clipboard is unavailable', async () => {
        vi.stubGlobal('navigator', {});
        await expect(copyTextToClipboard('hello')).resolves.toBe(false);
        vi.unstubAllGlobals();
    });
});
