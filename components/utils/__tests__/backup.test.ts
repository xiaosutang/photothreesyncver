import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { AppBackupData } from '../../../types';
import {
  BACKUP_FIELDS,
  NON_SYNC_STORAGE_KEYS,
  STORAGE_KEYS,
  applyBackupSnapshot,
  buildBackupSnapshot,
  collectRecoveryStorageKeys,
  hasLocalLibraryData,
  parseBackupPayload,
} from '../backup';

const createMemoryStorage = (): Storage => {
  const map = new Map<string, string>();
  return {
    get length() { return map.size; },
    clear: () => map.clear(),
    getItem: (key: string) => map.has(key) ? map.get(key)! : null,
    key: (index: number) => Array.from(map.keys())[index] ?? null,
    removeItem: (key: string) => { map.delete(key); },
    setItem: (key: string, value: string) => { map.set(key, String(value)); },
  };
};

const collectSourceFiles = (dir: string, files: string[] = []): string[] => {
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry === '__tests__' || entry === 'dist') continue;
    const full = path.join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) collectSourceFiles(full, files);
    else if (/\.(ts|tsx)$/.test(entry)) files.push(full);
  }
  return files;
};

describe('global backup registry', () => {
  it('registers every storage key as either syncable or explicitly non-sync', () => {
    const registered = new Set(BACKUP_FIELDS.flatMap((field) => field.storageKeys));
    const nonSync = new Set(NON_SYNC_STORAGE_KEYS);
    const missing = Object.values(STORAGE_KEYS).filter((key) => !registered.has(key) && !nonSync.has(key));
    expect(missing).toEqual([]);
  });

  it('catches new useLocalStorage keys that are not added to the backup registry', () => {
    const registered = new Set([
      ...BACKUP_FIELDS.flatMap((field) => field.storageKeys),
      ...NON_SYNC_STORAGE_KEYS,
    ]);
    const root = process.cwd();
    const files = [
      path.join(root, 'App.tsx'),
      ...collectSourceFiles(path.join(root, 'components')),
    ];
    const pattern = /use(?:LocalStorage|SessionStorage)(?:<[^>]*>)?\(\s*['"]([^'"]+)['"]/g;
    const missing: string[] = [];
    for (const file of files) {
      const content = readFileSync(file, 'utf8');
      let match: RegExpExecArray | null;
      while ((match = pattern.exec(content)) !== null) {
        if (!registered.has(match[1])) {
          missing.push(`${path.relative(root, file)}: ${match[1]}`);
        }
      }
    }
    expect(missing).toEqual([]);
  });

  it('builds a full snapshot including webdav config but never the webdav password', () => {
    const storage = createMemoryStorage();
    storage.setItem(STORAGE_KEYS.webdavUrl, JSON.stringify('https://dav.example.com/'));
    storage.setItem(STORAGE_KEYS.webdavUser, JSON.stringify('alice'));
    storage.setItem(STORAGE_KEYS.webdavPassword, JSON.stringify('super-secret-password'));
    storage.setItem(STORAGE_KEYS.albums, JSON.stringify([{
      id: 'a1',
      name: '旅行',
      description: '',
      images: [{ id: 'i1', url: 'https://example.com/a.jpg', title: '', description: '', dateAdded: '2026-01-01T00:00:00.000Z', tags: ['海边'] }],
      createdAt: '2026-01-01T00:00:00.000Z',
    }]));
    storage.setItem(STORAGE_KEYS.backupIncludeWebdav, JSON.stringify(false));

    const snapshot = buildBackupSnapshot({ storage, exportedAt: '2026-12-23T00:00:00.000Z' });
    expect(snapshot.version).toBe(2);
    expect(snapshot.albums).toHaveLength(1);
    expect(snapshot.webdav?.url).toBe('https://dav.example.com/');
    expect(snapshot.webdav?.user).toBe('alice');
    expect(snapshot.backupIncludeWebdav).toBe(false);
    expect(JSON.stringify(snapshot)).not.toContain('super-secret-password');

    const withoutWebdav = buildBackupSnapshot({ storage, includeWebdav: false });
    expect(withoutWebdav.webdav).toBeUndefined();
  });

  it('parses full backups and legacy album arrays', () => {
    const full = parseBackupPayload({
      version: 1,
      albums: [{ name: '旧相册', images: [{ url: 'https://example.com/a.jpg' }] }],
      folders: [{ name: '文件夹' }],
      profile: { name: '小明', signature: 'hi', avatarUrl: '/a.png', id: 'u1' },
      themeName: '海洋',
      mode: 'dark',
      isDeluxe: true,
      albumShape: 'square',
      spaceLayout: 'grid',
      webdav: { url: 'https://dav.example.com/', user: 'u', filename: 'b.json', proxy: '/api/proxy' },
    });
    expect(full.ok).toBe(true);
    if (full.ok) {
      expect(full.legacyAlbumsOnly).toBe(false);
      expect(full.data.albums).toHaveLength(1);
      expect(full.data.folders).toHaveLength(1);
      expect(full.data.profile?.name).toBe('小明');
      expect(full.data.themeName).toBe('海洋');
      expect(full.data.webdav?.url).toBe('https://dav.example.com/');
    }

    const legacy = parseBackupPayload([{ name: '旧版', images: [{ url: 'https://example.com/b.jpg' }] }]);
    expect(legacy.ok).toBe(true);
    if (legacy.ok) {
      expect(legacy.legacyAlbumsOnly).toBe(true);
      expect(legacy.data.albums).toHaveLength(1);
      expect(legacy.data.themeName).toBeUndefined();
    }

    const invalid = parseBackupPayload({ albums: [{ name: '坏数据', images: [{ title: 'no url' }] }] });
    expect(invalid.ok).toBe(false);
  });

  it('rejects backups with partially invalid albums or folders', () => {
    const validAlbum = { name: 'ok', images: [] };
    expect(parseBackupPayload({ albums: [validAlbum, null] }).ok).toBe(false);
    expect(parseBackupPayload({ albums: [validAlbum], folders: [null] }).ok).toBe(false);
    expect(parseBackupPayload({ albums: [validAlbum], folders: [{ name: 'f' }] }).ok).toBe(true);
    expect(parseBackupPayload([validAlbum, 'bad']).ok).toBe(false);
  });

  it('rejects non-array images and tags instead of silently dropping them', () => {
    expect(parseBackupPayload({ albums: [{ name: 'x', images: 'not-an-array' }] }).ok).toBe(false);
    expect(parseBackupPayload([{ name: 'x', images: 'not-an-array' }]).ok).toBe(false);
    expect(parseBackupPayload({
      albums: [{ name: 'x', images: [{ url: 'https://example.com/a.jpg', tags: 'bad' }] }],
    }).ok).toBe(false);
    expect(parseBackupPayload({
      albums: [{ name: 'x', images: [{ url: 'https://example.com/a.jpg', tags: ['ok'] }] }],
    }).ok).toBe(true);
  });

  it('preserves local leveling fields missing from a partial backup', () => {
    const storage = createMemoryStorage();
    storage.setItem(STORAGE_KEYS.leveling, JSON.stringify({
      totalXp: 20,
      checkInHistory: ['2026-12-08'],
      lastLoginDate: '2026-12-08',
      dailyXpGained: 10,
      xpHistory: [{ timestamp: '2026-12-08T00:00:00.000Z', reason: '每日签到', amount: 5 }],
    }));
    const parsed = parseBackupPayload({ albums: [], levelingData: { totalXp: 100 } });
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      applyBackupSnapshot(parsed.data, storage);
    }
    const leveling = JSON.parse(storage.getItem(STORAGE_KEYS.leveling) || '{}');
    expect(leveling.totalXp).toBe(100);
    expect(leveling.lastLoginDate).toBe('2026-12-08');
    expect(leveling.xpHistory).toHaveLength(1);
    expect(leveling.checkInHistory).toEqual(['2026-12-08']);
  });

  it('applies a snapshot atomically and rolls back when storage fails', () => {
    const storage = createMemoryStorage();
    storage.setItem(STORAGE_KEYS.themeName, JSON.stringify('默认'));
    storage.setItem(STORAGE_KEYS.albums, JSON.stringify([]));

    applyBackupSnapshot({
      albums: [{ id: 'a1', name: '新相册', description: '', images: [], createdAt: '2026-01-01T00:00:00.000Z' }],
      themeName: '薄荷',
      webdav: { url: 'https://dav.example.com/', user: 'bob', filename: 'x.json', proxy: '/api/proxy' },
    }, storage);

    expect(JSON.parse(storage.getItem(STORAGE_KEYS.albums) || '[]')).toHaveLength(1);
    expect(JSON.parse(storage.getItem(STORAGE_KEYS.themeName) || '""')).toBe('薄荷');
    expect(JSON.parse(storage.getItem(STORAGE_KEYS.webdavUser) || '""')).toBe('bob');

    const failing: Storage = {
      ...storage,
      get length() { return 0; },
      clear: () => undefined,
      getItem: (key: string) => storage.getItem(key),
      key: () => null,
      removeItem: (key: string) => storage.removeItem(key),
      setItem: (key: string, value: string) => {
        if (key === STORAGE_KEYS.webdavUser && value.includes('carol')) throw new Error('quota');
        storage.setItem(key, value);
      },
    };

    expect(() => applyBackupSnapshot({
      albums: [{ id: 'a2', name: '不应写入', description: '', images: [], createdAt: '2026-01-01T00:00:00.000Z' }],
      webdav: { url: 'https://dav.example.com/', user: 'carol', filename: 'x.json', proxy: '/api/proxy' },
    }, failing)).toThrow('quota');
    expect(JSON.parse(storage.getItem(STORAGE_KEYS.albums) || '[]')[0].id).toBe('a1');
    expect(JSON.parse(storage.getItem(STORAGE_KEYS.webdavUser) || '""')).toBe('bob');
  });

  it('detects local library data', () => {
    const storage = createMemoryStorage();
    expect(hasLocalLibraryData(storage)).toBe(false);
    storage.setItem(STORAGE_KEYS.albums, JSON.stringify([{ id: 'a', name: 'x', description: '', images: [], createdAt: '2026-01-01T00:00:00.000Z' }]));
    expect(hasLocalLibraryData(storage)).toBe(true);
  });

  it('treats local profile-only or settings-only changes as local data', () => {
    const storage = createMemoryStorage();
    storage.setItem(STORAGE_KEYS.profile, JSON.stringify({ name: '小明', signature: 'hi', avatarUrl: '/a.png', id: 'u1' }));
    expect(hasLocalLibraryData(storage)).toBe(true);

    const settingsStorage = createMemoryStorage();
    settingsStorage.setItem(STORAGE_KEYS.font, JSON.stringify('https://example.com/font.woff2'));
    expect(hasLocalLibraryData(settingsStorage)).toBe(true);
  });

  it('collects recovery keys across all accounts but excludes sensitive keys', () => {
    const storage = createMemoryStorage();
    storage.setItem('gallery-a-alice-data', JSON.stringify([]));
    storage.setItem('gallery-a-bob-data', JSON.stringify([]));
    storage.setItem('gallery-auth', JSON.stringify({ accessToken: 'x' }));
    storage.setItem('gallery-account-sessions', JSON.stringify({}));
    storage.setItem('gallery-webdav-password', JSON.stringify('secret'));
    storage.setItem('theme', JSON.stringify('dark'));
    storage.setItem('unrelated-key', JSON.stringify('keep'));

    const keys = collectRecoveryStorageKeys(storage, [
      'gallery-auth',
      'gallery-account-sessions',
      'gallery-webdav-password',
    ]);
    expect(keys).toContain('gallery-a-alice-data');
    expect(keys).toContain('gallery-a-bob-data');
    expect(keys).toContain('theme');
    expect(keys).not.toContain('gallery-auth');
    expect(keys).not.toContain('gallery-account-sessions');
    expect(keys).not.toContain('gallery-webdav-password');
    expect(keys).not.toContain('unrelated-key');
  });

  it('snapshot type contains all legacy backup fields', () => {
    const storage = createMemoryStorage();
    const snapshot: AppBackupData = buildBackupSnapshot({ storage });
    expect(snapshot).toHaveProperty('albums');
    expect(snapshot).toHaveProperty('folders');
    expect(snapshot).toHaveProperty('spaces');
    expect(snapshot).toHaveProperty('trash');
    expect(snapshot).toHaveProperty('profile');
    expect(snapshot).toHaveProperty('customFont');
    expect(snapshot).toHaveProperty('gridSize');
    expect(snapshot).toHaveProperty('levelingData');
    expect(snapshot).toHaveProperty('themeName');
    expect(snapshot).toHaveProperty('mode');
    expect(snapshot).toHaveProperty('isDeluxe');
    expect(snapshot).toHaveProperty('albumShape');
    expect(snapshot).toHaveProperty('spaceLayout');
    expect(snapshot).toHaveProperty('webdav');
    expect(snapshot).toHaveProperty('backupIncludeWebdav');
  });
});
