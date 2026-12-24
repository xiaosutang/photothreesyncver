import { afterEach, describe, expect, it, vi } from 'vitest';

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

describe('account sync metadata setup', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it('preserves an existing valid sync baseline when switching back to an account', async () => {
    const storage = createMemoryStorage();
    const existing = {
      userId: 'bob',
      baseRevision: 5,
      dirty: false,
      lastSyncedAt: '2026-12-23T00:00:00.000Z',
    };
    storage.setItem('gallery-a-bob-sync-meta', JSON.stringify(existing));
    vi.stubGlobal('window', { localStorage: storage });
    vi.resetModules();
    const accounts = await import('../accounts');

    accounts.ensureAccountSyncMeta('bob');
    expect(JSON.parse(storage.getItem('gallery-a-bob-sync-meta') || '{}')).toEqual(existing);
  });

  it('repairs an old baseRevision 0 / dirty false baseline when local data exists', async () => {
    const storage = createMemoryStorage();
    storage.setItem('gallery-a-bob-sync-meta', JSON.stringify({
      userId: 'bob',
      baseRevision: 0,
      dirty: false,
      lastSyncedAt: null,
    }));
    storage.setItem('gallery-a-bob-profile', JSON.stringify({
      name: '小明',
      signature: 'hi',
      avatarUrl: '/a.png',
      id: 'u1',
    }));
    vi.stubGlobal('window', { localStorage: storage });
    vi.resetModules();
    const accounts = await import('../accounts');

    accounts.ensureAccountSyncMeta('bob');
    expect(JSON.parse(storage.getItem('gallery-a-bob-sync-meta') || '{}')).toEqual({
      userId: 'bob',
      baseRevision: 0,
      dirty: true,
      lastSyncedAt: null,
    });
  });

  it('marks an account dirty when only local profile/settings data exists', async () => {
    const storage = createMemoryStorage();
    storage.setItem('gallery-a-bob-profile', JSON.stringify({
      name: '小明',
      signature: 'hi',
      avatarUrl: '/a.png',
      id: 'u1',
    }));
    vi.stubGlobal('window', { localStorage: storage });
    vi.resetModules();
    const accounts = await import('../accounts');

    accounts.ensureAccountSyncMeta('bob');
    expect(JSON.parse(storage.getItem('gallery-a-bob-sync-meta') || '{}')).toEqual({
      userId: 'bob',
      baseRevision: 0,
      dirty: true,
      lastSyncedAt: null,
    });
  });
});
