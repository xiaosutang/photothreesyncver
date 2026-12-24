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

describe('account storage keys at module load', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it('keeps theme name and mode on distinct keys for the active account', async () => {
    const storage = createMemoryStorage();
    storage.setItem('gallery-active-identity', JSON.stringify({
      kind: 'account',
      userId: 'u1',
      username: 'Alice',
      onboarded: true,
    }));
    storage.setItem('gallery-a-u1-theme', JSON.stringify('薄荷'));
    vi.stubGlobal('window', { localStorage: storage });
    vi.resetModules();

    const backup = await import('../backup');
    expect(backup.STORAGE_KEYS.themeName).toBe('gallery-a-u1-theme-name');
    expect(backup.STORAGE_KEYS.mode).toBe('gallery-a-u1-theme');
    expect(backup.STORAGE_KEYS.themeName).not.toBe(backup.STORAGE_KEYS.mode);
    expect(storage.getItem('gallery-a-u1-theme-name')).toBe(JSON.stringify('薄荷'));
    expect(storage.getItem('gallery-a-u1-theme')).toBeNull();
  });

  it('keeps the legacy light/dark value in the mode key', async () => {
    const storage = createMemoryStorage();
    storage.setItem('gallery-active-identity', JSON.stringify({
      kind: 'account',
      userId: 'u2',
      username: 'Bob',
      onboarded: true,
    }));
    storage.setItem('gallery-a-u2-theme', JSON.stringify('dark'));
    vi.stubGlobal('window', { localStorage: storage });
    vi.resetModules();

    const backup = await import('../backup');
    expect(backup.STORAGE_KEYS.themeName).toBe('gallery-a-u2-theme-name');
    expect(storage.getItem('gallery-a-u2-theme')).toBe(JSON.stringify('dark'));
    expect(storage.getItem('gallery-a-u2-theme-name')).toBeNull();
  });
});
