import type {
  Album,
  AlbumShape,
  AppBackupData,
  Folder,
  GridSize,
  LevelingData,
  Space,
  ThemeMode,
  TrashEntry,
  UserProfile,
} from '../../types';
import {
  isRecord,
  normalizeAlbums,
  normalizeFolders,
  normalizeLeveling,
  normalizeProfile,
  normalizeSpaces,
  normalizeTrash,
} from './dataValidation';
import { DEFAULT_SPACES, mergeDefaultSpaces } from './spaces';

export const BACKUP_VERSION = 2;

export const getPreferredThemeMode = (): ThemeMode => {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
};

const BASE_STORAGE_KEYS = {
  albums: 'gallery-data',
  folders: 'gallery-folders',
  spaces: 'gallery-spaces',
  spaceLayout: 'gallery-space-layout',
  profile: 'gallery-profile',
  font: 'gallery-font',
  gridSize: 'gallery-grid-size',
  leveling: 'gallery-leveling',
  themeName: 'gallery-theme',
  mode: 'theme',
  deluxe: 'gallery-deluxe',
  albumShape: 'gallery-album-shape',
  trash: 'gallery-trash',
  webdavUrl: 'gallery-webdav-url',
  webdavUser: 'gallery-webdav-user',
  webdavFilename: 'gallery-webdav-filename',
  webdavProxy: 'gallery-webdav-proxy',
  backupIncludeWebdav: 'gallery-backup-include-webdav',
  webdavPassword: 'gallery-webdav-password',
  auth: 'gallery-auth',
  syncMeta: 'gallery-sync-meta',
  deviceId: 'gallery-device-id',
  localBackup: 'gallery-sync-last-local-backup',
  introEnabled: 'gallery-intro-enabled',
  introDuration: 'gallery-intro-duration',
  appreciateDuration: 'gallery-appreciate-duration',
  appreciateCount: 'gallery-appreciate-count',
  appreciateShowTitle: 'gallery-appreciate-show-title',
  identity: 'gallery-active-identity',
  accountRegistry: 'gallery-account-registry',
  accountSessions: 'gallery-account-sessions',
} as const;

export type StorageKeyName = keyof typeof BASE_STORAGE_KEYS;

const GLOBAL_KEY_NAMES: StorageKeyName[] = [
  'webdavPassword',
  'auth',
  'deviceId',
  'localBackup',
  'identity',
  'accountRegistry',
  'accountSessions',
];

const GLOBAL_KEY_VALUES = new Set<string>(GLOBAL_KEY_NAMES.map((name) => BASE_STORAGE_KEYS[name]));

export interface StoredIdentity {
  kind: 'guest' | 'account';
  userId?: string;
  username?: string;
  onboarded: boolean;
}

const hasWindowStorage = (): boolean =>
  typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';

const sanitizeUserId = (userId: string): string => userId.replace(/[^A-Za-z0-9_-]/g, '_');

const getAccountModeKey = (safeUserId: string): string => `gallery-a-${safeUserId}-theme`;
const getAccountThemeNameKey = (safeUserId: string): string => `gallery-a-${safeUserId}-theme-name`;

const toAccountKey = (baseKey: string, safeUserId: string): string => {
  if (baseKey === BASE_STORAGE_KEYS.mode) return getAccountModeKey(safeUserId);
  if (baseKey === BASE_STORAGE_KEYS.themeName) return getAccountThemeNameKey(safeUserId);
  if (baseKey.startsWith('gallery-')) return `gallery-a-${safeUserId}-${baseKey.slice('gallery-'.length)}`;
  return baseKey;
};

export const getAccountSyncMetaKey = (userId: string): string =>
  toAccountKey(BASE_STORAGE_KEYS.syncMeta, sanitizeUserId(userId));

export const getAccountThemeStorageKeys = (userId: string): { themeName: string; mode: string } => {
  const safeUserId = sanitizeUserId(userId);
  return {
    themeName: getAccountThemeNameKey(safeUserId),
    mode: getAccountModeKey(safeUserId),
  };
};

/**
 * Earlier builds stored both the theme name and light/dark mode under the same
 * account key (`gallery-a-<id>-theme`). Move a leftover theme name to its own
 * key so the mode key can hold `light`/`dark` again.
 */
export const migrateLegacyAccountThemeKeys = (storage: Storage, userId: string): void => {
  const safeUserId = sanitizeUserId(userId);
  const modeKey = getAccountModeKey(safeUserId);
  const themeNameKey = getAccountThemeNameKey(safeUserId);
  const legacyRaw = storage.getItem(modeKey);
  if (legacyRaw === null) return;
  let parsed: unknown;
  try {
    parsed = JSON.parse(legacyRaw);
  } catch {
    return;
  }
  if (typeof parsed !== 'string' || parsed === 'light' || parsed === 'dark') return;
  if (storage.getItem(themeNameKey) === null) {
    storage.setItem(themeNameKey, legacyRaw);
  }
  storage.removeItem(modeKey);
};

const safeReadJson = <T,>(storage: Storage, key: string): T | null => {
  try {
    const raw = storage.getItem(key);
    return raw === null ? null : JSON.parse(raw) as T;
  } catch {
    return null;
  }
};

const migrateLegacyKeysForAccount = (storage: Storage, userId: string): void => {
  const safeId = sanitizeUserId(userId);
  (Object.entries(BASE_STORAGE_KEYS) as Array<[StorageKeyName, string]>).forEach(([name, baseKey]) => {
    if (GLOBAL_KEY_NAMES.includes(name)) return;
    if (baseKey === BASE_STORAGE_KEYS.identity) return;
    const source = storage.getItem(baseKey);
    if (source === null) return;
    const target = toAccountKey(baseKey, safeId);
    if (storage.getItem(target) === null) {
      storage.setItem(target, source);
    }
    storage.removeItem(baseKey);
  });
};

const addRegistryEntry = (storage: Storage, userId: string, username: string): void => {
  const raw = safeReadJson<{ accounts?: Array<{ userId: string; username: string }> }>(storage, BASE_STORAGE_KEYS.accountRegistry);
  const accounts = Array.isArray(raw?.accounts) ? raw!.accounts : [];
  if (accounts.some((account) => account.userId === userId)) return;
  accounts.push({ userId, username });
  storage.setItem(BASE_STORAGE_KEYS.accountRegistry, JSON.stringify({ accounts }));
};

const resolveInitialIdentity = (): StoredIdentity => {
  if (!hasWindowStorage()) return { kind: 'guest', onboarded: true };
  const storage = window.localStorage;
  const stored = safeReadJson<StoredIdentity>(storage, BASE_STORAGE_KEYS.identity);
  if (stored && (stored.kind === 'guest' || (stored.kind === 'account' && stored.userId))) {
    if (stored.kind === 'account' && stored.userId) {
      try {
        migrateLegacyAccountThemeKeys(storage, stored.userId);
      } catch (error) {
        console.error('Failed to migrate legacy account theme keys', error);
      }
    }
    return { ...stored, onboarded: stored.onboarded !== false };
  }

  const auth = safeReadJson<{ user?: { id?: string; username?: string } }>(storage, BASE_STORAGE_KEYS.auth);
  if (auth?.user?.id) {
    const identity: StoredIdentity = {
      kind: 'account',
      userId: auth.user.id,
      username: auth.user.username || '账号',
      onboarded: true,
    };
    try {
      migrateLegacyKeysForAccount(storage, auth.user.id);
      migrateLegacyAccountThemeKeys(storage, auth.user.id);
      addRegistryEntry(storage, auth.user.id, identity.username || '账号');
      const sessions = safeReadJson<Record<string, unknown>>(storage, BASE_STORAGE_KEYS.accountSessions) ?? {};
      sessions[auth.user.id] = auth;
      storage.setItem(BASE_STORAGE_KEYS.accountSessions, JSON.stringify(sessions));
      storage.setItem(BASE_STORAGE_KEYS.identity, JSON.stringify(identity));
    } catch (error) {
      console.error('Failed to migrate legacy account storage', error);
    }
    return identity;
  }

  const hasLegacyData = storage.getItem(BASE_STORAGE_KEYS.albums) !== null
    || storage.getItem(BASE_STORAGE_KEYS.folders) !== null;
  if (hasLegacyData) {
    const identity: StoredIdentity = { kind: 'guest', onboarded: true };
    try {
      storage.setItem(BASE_STORAGE_KEYS.identity, JSON.stringify(identity));
    } catch {
      // ignore storage failures
    }
    return identity;
  }

  return { kind: 'guest', onboarded: false };
};

const ACTIVE_IDENTITY = resolveInitialIdentity();
const ACCOUNT_PREFIX = ACTIVE_IDENTITY.kind === 'account' && ACTIVE_IDENTITY.userId
  ? `gallery-a-${sanitizeUserId(ACTIVE_IDENTITY.userId)}-`
  : '';

const mapStorageKey = (baseKey: string): string => {
  if (!ACCOUNT_PREFIX || GLOBAL_KEY_VALUES.has(baseKey)) return baseKey;
  return toAccountKey(baseKey, ACCOUNT_PREFIX.slice('gallery-a-'.length, -1));
};

/**
 * Single source of truth for every persisted storage key.
 * Data keys are namespaced per local account so switching accounts never mixes libraries.
 */
export const STORAGE_KEYS = Object.fromEntries(
  Object.entries(BASE_STORAGE_KEYS).map(([name, baseKey]) => [name, mapStorageKey(baseKey)])
) as Record<StorageKeyName, string>;

export const getActiveIdentity = (): StoredIdentity => ACTIVE_IDENTITY;

export const isOnboarded = (): boolean => ACTIVE_IDENTITY.onboarded;

export const NON_SYNC_STORAGE_KEYS: string[] = [
  STORAGE_KEYS.webdavPassword,
  STORAGE_KEYS.auth,
  STORAGE_KEYS.syncMeta,
  STORAGE_KEYS.deviceId,
  STORAGE_KEYS.localBackup,
  STORAGE_KEYS.identity,
  STORAGE_KEYS.accountRegistry,
  STORAGE_KEYS.accountSessions,
];

export const DEFAULT_LEVELING: LevelingData = {
  totalXp: 0,
  checkInHistory: [],
  lastLoginDate: null,
  dailyXpGained: 0,
  xpHistory: [],
};

export const DEFAULT_PROFILE: UserProfile = {
  name: '游客',
  signature: '记录生活中的点点滴滴。',
  avatarUrl: '/placeholder.svg',
  id: 'user-default',
};

export const DEFAULT_WEBDAV_CONFIG = {
  url: '',
  user: '',
  filename: 'gallery_backup.json',
  proxy: '/api/proxy',
};

export const DEFAULT_INTRO_ENABLED = true;
export const DEFAULT_INTRO_DURATION = 5;
export const INTRO_DURATION_MIN = 1;
export const INTRO_DURATION_MAX = 120;
export const DEFAULT_APPRECIATE_DURATION = 30;
export const APPRECIATE_DURATION_MIN = 0;
export const APPRECIATE_DURATION_MAX = 600;
export const DEFAULT_APPRECIATE_COUNT = 48;
export const APPRECIATE_COUNT_MIN = 8;
export const APPRECIATE_COUNT_MAX = 120;
export const DEFAULT_APPRECIATE_SHOW_TITLE = true;

const GRID_SIZES: GridSize[] = [2, 3, 4, 5];

const readJson = (storage: Storage, key: string, fallback: unknown): unknown => {
  try {
    const raw = storage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
};

const writeJson = (storage: Storage, key: string, value: unknown): void => {
  storage.setItem(key, JSON.stringify(value));
};

const normalizeGridSize = (raw: unknown, current: unknown): GridSize =>
  GRID_SIZES.includes(raw as GridSize) ? raw as GridSize : (GRID_SIZES.includes(current as GridSize) ? current as GridSize : 3);

const normalizeMode = (raw: unknown, current: unknown): ThemeMode =>
  raw === 'light' || raw === 'dark' ? raw : (current === 'dark' ? 'dark' : 'light');

const normalizeAlbumShape = (raw: unknown, current: unknown): AlbumShape =>
  raw === 'standard' || raw === 'square' ? raw : (current === 'square' ? 'square' : 'standard');

const normalizeSpaceLayout = (raw: unknown, current: unknown): 'float' | 'grid' =>
  raw === 'float' || raw === 'grid' ? raw : (current === 'grid' ? 'grid' : 'float');

const normalizeText = (raw: unknown, current: unknown, fallback = ''): string =>
  typeof raw === 'string' ? raw : (typeof current === 'string' ? current : fallback);

const normalizeBoolean = (raw: unknown, current: unknown, fallback: boolean): boolean =>
  typeof raw === 'boolean' ? raw : (typeof current === 'boolean' ? current : fallback);

const normalizeIntroDuration = (raw: unknown, current: unknown): number => {
  const value = typeof raw === 'number' && Number.isFinite(raw)
    ? raw
    : (typeof current === 'number' && Number.isFinite(current) ? current : DEFAULT_INTRO_DURATION);
  return Math.min(INTRO_DURATION_MAX, Math.max(INTRO_DURATION_MIN, Math.round(value)));
};

const normalizeAppreciateDuration = (raw: unknown, current: unknown): number => {
  const value = typeof raw === 'number' && Number.isFinite(raw)
    ? raw
    : (typeof current === 'number' && Number.isFinite(current) ? current : DEFAULT_APPRECIATE_DURATION);
  return Math.min(APPRECIATE_DURATION_MAX, Math.max(APPRECIATE_DURATION_MIN, Math.round(value)));
};

const normalizeAppreciateCount = (raw: unknown, current: unknown): number => {
  const value = typeof raw === 'number' && Number.isFinite(raw)
    ? raw
    : (typeof current === 'number' && Number.isFinite(current) ? current : DEFAULT_APPRECIATE_COUNT);
  return Math.min(APPRECIATE_COUNT_MAX, Math.max(APPRECIATE_COUNT_MIN, Math.round(value)));
};

export interface BackupFieldDefinition {
  name: keyof AppBackupData;
  storageKeys: string[];
  read: (storage: Storage) => unknown;
  write: (storage: Storage, value: unknown) => void;
  normalize: (raw: unknown, current: unknown) => unknown;
}

const jsonField = <T,>(
  name: keyof AppBackupData,
  key: string,
  fallback: T,
  normalize: (raw: unknown, current: T) => T
): BackupFieldDefinition => ({
  name,
  storageKeys: [key],
  read: (storage) => readJson(storage, key, fallback),
  write: (storage, value) => writeJson(storage, key, value),
  normalize: (raw, current) => normalize(raw, current as T),
});

export const BACKUP_FIELDS: BackupFieldDefinition[] = [
  jsonField<Album[]>('albums', STORAGE_KEYS.albums, [], (raw) => normalizeAlbums(raw)),
  jsonField<Folder[]>('folders', STORAGE_KEYS.folders, [], (raw) => normalizeFolders(raw)),
  jsonField<Space[]>(
    'spaces',
    STORAGE_KEYS.spaces,
    DEFAULT_SPACES,
    (raw, current) => mergeDefaultSpaces(normalizeSpaces(raw ?? current))
  ),
  jsonField<TrashEntry[]>('trash', STORAGE_KEYS.trash, [], (raw) => normalizeTrash(raw)),
  jsonField<UserProfile>(
    'profile',
    STORAGE_KEYS.profile,
    DEFAULT_PROFILE,
    (raw, current) => normalizeProfile(raw, isRecord(current) ? current as UserProfile : DEFAULT_PROFILE)
  ),
  jsonField<string>('customFont', STORAGE_KEYS.font, '', (raw, current) => normalizeText(raw, current)),
  jsonField<GridSize>('gridSize', STORAGE_KEYS.gridSize, 3, normalizeGridSize),
  jsonField<LevelingData>(
    'levelingData',
    STORAGE_KEYS.leveling,
    DEFAULT_LEVELING,
    (raw, current) => normalizeLeveling(raw, isRecord(current) ? current as LevelingData : DEFAULT_LEVELING)
  ),
  jsonField<string>('themeName', STORAGE_KEYS.themeName, '默认', (raw, current) => normalizeText(raw, current, '默认')),
  jsonField<ThemeMode>('mode', STORAGE_KEYS.mode, getPreferredThemeMode(), normalizeMode),
  jsonField<boolean>('isDeluxe', STORAGE_KEYS.deluxe, false, (raw, current) => normalizeBoolean(raw, current, false)),
  jsonField<AlbumShape>('albumShape', STORAGE_KEYS.albumShape, 'standard', normalizeAlbumShape),
  jsonField<'float' | 'grid'>('spaceLayout', STORAGE_KEYS.spaceLayout, 'float', normalizeSpaceLayout),
  jsonField<boolean>('introEnabled', STORAGE_KEYS.introEnabled, DEFAULT_INTRO_ENABLED, (raw, current) => normalizeBoolean(raw, current, DEFAULT_INTRO_ENABLED)),
  jsonField<number>('introDuration', STORAGE_KEYS.introDuration, DEFAULT_INTRO_DURATION, normalizeIntroDuration),
  jsonField<number>('appreciateDuration', STORAGE_KEYS.appreciateDuration, DEFAULT_APPRECIATE_DURATION, normalizeAppreciateDuration),
  jsonField<number>('appreciateCount', STORAGE_KEYS.appreciateCount, DEFAULT_APPRECIATE_COUNT, normalizeAppreciateCount),
  jsonField<boolean>('appreciateShowTitle', STORAGE_KEYS.appreciateShowTitle, DEFAULT_APPRECIATE_SHOW_TITLE, (raw, current) => normalizeBoolean(raw, current, DEFAULT_APPRECIATE_SHOW_TITLE)),
  jsonField<boolean>(
    'backupIncludeWebdav',
    STORAGE_KEYS.backupIncludeWebdav,
    true,
    (raw, current) => normalizeBoolean(raw, current, true)
  ),
  {
    name: 'webdav',
    storageKeys: [
      STORAGE_KEYS.webdavUrl,
      STORAGE_KEYS.webdavUser,
      STORAGE_KEYS.webdavFilename,
      STORAGE_KEYS.webdavProxy,
    ],
    read: (storage) => ({
      url: normalizeText(readJson(storage, STORAGE_KEYS.webdavUrl, ''), '', ''),
      user: normalizeText(readJson(storage, STORAGE_KEYS.webdavUser, ''), '', ''),
      filename: normalizeText(readJson(storage, STORAGE_KEYS.webdavFilename, DEFAULT_WEBDAV_CONFIG.filename), '', DEFAULT_WEBDAV_CONFIG.filename),
      proxy: normalizeText(readJson(storage, STORAGE_KEYS.webdavProxy, DEFAULT_WEBDAV_CONFIG.proxy), '', DEFAULT_WEBDAV_CONFIG.proxy),
    }),
    write: (storage, value) => {
      const config = isRecord(value) ? value : {};
      writeJson(storage, STORAGE_KEYS.webdavUrl, normalizeText(config.url, '', ''));
      writeJson(storage, STORAGE_KEYS.webdavUser, normalizeText(config.user, '', ''));
      writeJson(storage, STORAGE_KEYS.webdavFilename, normalizeText(config.filename, '', DEFAULT_WEBDAV_CONFIG.filename));
      writeJson(storage, STORAGE_KEYS.webdavProxy, normalizeText(config.proxy, '', DEFAULT_WEBDAV_CONFIG.proxy));
    },
    normalize: (raw, current) => {
      if (!isRecord(raw)) return current;
      const currentConfig = isRecord(current) ? current : DEFAULT_WEBDAV_CONFIG;
      return {
        url: normalizeText(raw.url, currentConfig.url, ''),
        user: normalizeText(raw.user, currentConfig.user, ''),
        filename: normalizeText(raw.filename, currentConfig.filename, DEFAULT_WEBDAV_CONFIG.filename),
        proxy: normalizeText(raw.proxy, currentConfig.proxy, DEFAULT_WEBDAV_CONFIG.proxy),
      };
    },
  },
];

export interface BuildBackupOptions {
  storage?: Storage;
  includeWebdav?: boolean;
  exportedAt?: string;
}

export const buildBackupSnapshot = (options: BuildBackupOptions = {}): AppBackupData => {
  const storage = options.storage ?? window.localStorage;
  const includeWebdav = options.includeWebdav !== false;
  const snapshot: Record<string, unknown> = {
    version: BACKUP_VERSION,
    exportedAt: options.exportedAt ?? new Date().toISOString(),
  };

  for (const field of BACKUP_FIELDS) {
    if (field.name === 'webdav' && !includeWebdav) continue;
    snapshot[field.name] = field.read(storage);
  }

  return snapshot as unknown as AppBackupData;
};

export type ParsedBackup = Partial<AppBackupData> & { albums: Album[] };

export type BackupParseResult =
  | { ok: true; data: ParsedBackup; legacyAlbumsOnly: boolean }
  | { ok: false; error: string };

const countRawImages = (albums: unknown[]): number =>
  albums.reduce<number>((total, album) =>
    total + (isRecord(album) && Array.isArray(album.images) ? album.images.length : 0), 0);

const has = (record: Record<string, unknown>, key: string): boolean =>
  Object.prototype.hasOwnProperty.call(record, key);

const hasInvalidMediaCollections = (albums: unknown[]): boolean =>
  albums.some((album) => {
    if (!isRecord(album)) return false;
    if (has(album, 'images') && !Array.isArray(album.images)) return true;
    if (!Array.isArray(album.images)) return false;
    return album.images.some((image) =>
      isRecord(image) && has(image, 'tags') && !Array.isArray(image.tags));
  });

/**
 * Validates an imported/cloud payload (legacy album array or full backup object).
 * Only fields that are present in the payload are returned, so partial legacy imports keep other settings.
 */
export const parseBackupPayload = (input: unknown): BackupParseResult => {
  try {
    if (Array.isArray(input)) {
      if (hasInvalidMediaCollections(input)) {
        return { ok: false, error: 'Some media entries are invalid' };
      }
      const albums = normalizeAlbums(input);
      if (albums.length < input.length) return { ok: false, error: 'Some albums are invalid' };
      if (albums.reduce((total, album) => total + album.images.length, 0) < countRawImages(input)) {
        return { ok: false, error: 'Some media entries are invalid' };
      }
      return { ok: true, data: { albums }, legacyAlbumsOnly: true };
    }

    if (!isRecord(input) || !Array.isArray(input.albums)) {
      return { ok: false, error: 'Invalid data format' };
    }

    if (hasInvalidMediaCollections(input.albums)) {
      return { ok: false, error: 'Some media entries are invalid' };
    }
    const albums = normalizeAlbums(input.albums);
    if (albums.length < input.albums.length) return { ok: false, error: 'Some albums are invalid' };
    if (albums.reduce((total, album) => total + album.images.length, 0) < countRawImages(input.albums)) {
      return { ok: false, error: 'Some media entries are invalid' };
    }

    const data: ParsedBackup = { albums };
    const record = input as Record<string, unknown>;

    if (Array.isArray(record.folders)) {
      const normalized = normalizeFolders(record.folders);
      if (normalized.length < record.folders.length) {
        return { ok: false, error: 'Some folders are invalid' };
      }
      data.folders = normalized;
    }
    if (Array.isArray(record.spaces)) {
      const normalized = normalizeSpaces(record.spaces);
      if (record.spaces.length > 0 && normalized.length < record.spaces.length) {
        return { ok: false, error: 'Some spaces are invalid' };
      }
      data.spaces = mergeDefaultSpaces(normalized);
    }
    if (Array.isArray(record.trash)) {
      const normalized = normalizeTrash(record.trash);
      if (record.trash.length > 0 && normalized.length < record.trash.length) {
        return { ok: false, error: 'Some trash entries are invalid' };
      }
      data.trash = normalized;
    }
    if (isRecord(record.webdav)) {
      const rawWebdav = record.webdav;
      data.webdav = {
        url: typeof rawWebdav.url === 'string' ? rawWebdav.url : '',
        user: typeof rawWebdav.user === 'string' ? rawWebdav.user : '',
        filename: typeof rawWebdav.filename === 'string' ? rawWebdav.filename : DEFAULT_WEBDAV_CONFIG.filename,
        proxy: typeof rawWebdav.proxy === 'string' ? rawWebdav.proxy : DEFAULT_WEBDAV_CONFIG.proxy,
      };
    }
    if (isRecord(record.profile)) {
      data.profile = normalizeProfile(record.profile, DEFAULT_PROFILE);
    }
    if (isRecord(record.levelingData)) {
      const rawLeveling = record.levelingData;
      const normalized = normalizeLeveling(rawLeveling, DEFAULT_LEVELING);
      const partial: Partial<LevelingData> = { ...normalized };
      if (!has(rawLeveling, 'totalXp')) delete partial.totalXp;
      if (!has(rawLeveling, 'checkInHistory') && !has(rawLeveling, 'lastCheckInDate')) delete partial.checkInHistory;
      if (!has(rawLeveling, 'lastLoginDate')) delete partial.lastLoginDate;
      if (!has(rawLeveling, 'dailyXpGained')) delete partial.dailyXpGained;
      if (!has(rawLeveling, 'xpHistory')) delete partial.xpHistory;
      data.levelingData = partial as LevelingData;
    }
    if (typeof record.customFont === 'string') data.customFont = record.customFont;
    if (GRID_SIZES.includes(record.gridSize as GridSize)) data.gridSize = record.gridSize as GridSize;
    if (typeof record.themeName === 'string') data.themeName = record.themeName;
    if (record.mode === 'light' || record.mode === 'dark') data.mode = record.mode;
    if (typeof record.isDeluxe === 'boolean') data.isDeluxe = record.isDeluxe;
    if (record.albumShape === 'standard' || record.albumShape === 'square') data.albumShape = record.albumShape;
    if (record.spaceLayout === 'float' || record.spaceLayout === 'grid') data.spaceLayout = record.spaceLayout;
    if (typeof record.introEnabled === 'boolean') data.introEnabled = record.introEnabled;
    if (typeof record.introDuration === 'number' && Number.isFinite(record.introDuration)) {
      data.introDuration = normalizeIntroDuration(record.introDuration, DEFAULT_INTRO_DURATION);
    }
    if (typeof record.appreciateDuration === 'number' && Number.isFinite(record.appreciateDuration)) {
      data.appreciateDuration = normalizeAppreciateDuration(record.appreciateDuration, DEFAULT_APPRECIATE_DURATION);
    }
    if (typeof record.appreciateCount === 'number' && Number.isFinite(record.appreciateCount)) {
      data.appreciateCount = normalizeAppreciateCount(record.appreciateCount, DEFAULT_APPRECIATE_COUNT);
    }
    if (typeof record.appreciateShowTitle === 'boolean') data.appreciateShowTitle = record.appreciateShowTitle;
    if (typeof record.backupIncludeWebdav === 'boolean') data.backupIncludeWebdav = record.backupIncludeWebdav;

    return { ok: true, data, legacyAlbumsOnly: false };
  } catch (error) {
    console.error('Failed to parse backup payload', error);
    return { ok: false, error: 'Invalid data format' };
  }
};

export const applyBackupSnapshot = (
  snapshot: Partial<AppBackupData>,
  storage: Storage = window.localStorage
): string[] => {
  const previous = new Map<string, string | null>();
  const writtenKeys: string[] = [];

  try {
    for (const field of BACKUP_FIELDS) {
      if (!Object.prototype.hasOwnProperty.call(snapshot, field.name)) continue;
      const rawValue = (snapshot as Record<string, unknown>)[field.name];
      if (rawValue === undefined) continue;
      field.storageKeys.forEach((key) => {
        if (!previous.has(key)) previous.set(key, storage.getItem(key));
      });
      const current = field.read(storage);
      const normalized = field.normalize(rawValue, current);
      field.write(storage, normalized);
      writtenKeys.push(...field.storageKeys);
    }
    if (typeof window !== 'undefined' && storage === window.localStorage && writtenKeys.length > 0) {
      Array.from(new Set(writtenKeys)).forEach((key) => {
        window.dispatchEvent(new CustomEvent('gallery-local-change', { detail: { key } }));
      });
    }
    return writtenKeys;
  } catch (error) {
    previous.forEach((value, key) => {
      try {
        if (value === null) storage.removeItem(key);
        else storage.setItem(key, value);
      } catch {
        console.error('Failed to roll back storage key', key);
      }
    });
    throw error;
  }
};

const createEmptyStorage = (): Storage => ({
  get length() { return 0; },
  clear: () => undefined,
  getItem: () => null,
  key: () => null,
  removeItem: () => undefined,
  setItem: () => undefined,
});

export const hasLocalLibraryData = (storage: Storage = window.localStorage): boolean => {
  const emptyStorage = createEmptyStorage();
  return BACKUP_FIELDS.some((field) => {
    const current = field.read(storage);
    const defaultValue = field.read(emptyStorage);
    return JSON.stringify(current) !== JSON.stringify(defaultValue);
  });
};

export const hasLocalDataForAccount = (
  userId: string,
  storage: Storage = window.localStorage
): boolean => {
  const safeUserId = sanitizeUserId(userId);
  const keyMap = new Map<string, string>();
  (Object.entries(BASE_STORAGE_KEYS) as Array<[StorageKeyName, string]>).forEach(([name, baseKey]) => {
    const currentKey = STORAGE_KEYS[name];
    const targetKey = GLOBAL_KEY_NAMES.includes(name) ? baseKey : toAccountKey(baseKey, safeUserId);
    keyMap.set(currentKey, targetKey);
  });
  const accountStorage: Storage = {
    get length() { return storage.length; },
    clear: () => undefined,
    getItem: (key) => storage.getItem(keyMap.get(key) ?? key),
    key: (index) => storage.key(index),
    removeItem: () => undefined,
    setItem: () => undefined,
  };
  return hasLocalLibraryData(accountStorage);
};

export const collectRecoveryStorageKeys = (
  storage: Storage,
  sensitiveKeys: Iterable<string>
): string[] => {
  const sensitive = new Set(sensitiveKeys);
  const keys = new Set<string>(Object.values(BASE_STORAGE_KEYS));
  keys.add('theme');
  for (let index = 0; index < storage.length; index += 1) {
    const key = storage.key(index);
    if (key && (key.startsWith('gallery-') || key === 'theme')) keys.add(key);
  }
  return Array.from(keys).filter((key) => !sensitive.has(key));
};

export const isSyncableStorageKey = (key: string): boolean =>
  BACKUP_FIELDS.some((field) => field.storageKeys.includes(key));
