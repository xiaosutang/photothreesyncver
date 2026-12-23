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

/**
 * Single source of truth for every persisted storage key.
 * If you add a new persisted feature, add its key here and register a field in BACKUP_FIELDS
 * (unless it is device-local / secret and listed in NON_SYNC_STORAGE_KEYS).
 * The backup test fails when a key is not registered, so cloud sync / export / import stay global.
 */
export const STORAGE_KEYS = {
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
} as const;

export const NON_SYNC_STORAGE_KEYS: string[] = [
  STORAGE_KEYS.webdavPassword,
  STORAGE_KEYS.auth,
  STORAGE_KEYS.syncMeta,
  STORAGE_KEYS.deviceId,
  STORAGE_KEYS.localBackup,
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

export interface BackupFieldDefinition {
  name: keyof AppBackupData;
  storageKeys: string[];
  read: (storage: Storage) => unknown;
  write: (storage: Storage, value: unknown) => void;
  normalize: (raw: unknown, current: unknown) => unknown;
}

const jsonField = <T>(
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
  jsonField<ThemeMode>('mode', STORAGE_KEYS.mode, 'light', normalizeMode),
  jsonField<boolean>('isDeluxe', STORAGE_KEYS.deluxe, false, (raw, current) => normalizeBoolean(raw, current, false)),
  jsonField<AlbumShape>('albumShape', STORAGE_KEYS.albumShape, 'standard', normalizeAlbumShape),
  jsonField<'float' | 'grid'>('spaceLayout', STORAGE_KEYS.spaceLayout, 'float', normalizeSpaceLayout),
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

/**
 * Validates an imported/cloud payload (legacy album array or full backup object).
 * Only fields that are present in the payload are returned, so partial legacy imports keep other settings.
 */
export const parseBackupPayload = (input: unknown): BackupParseResult => {
  try {
    if (Array.isArray(input)) {
      const albums = normalizeAlbums(input);
      if (input.length > 0 && albums.length === 0) return { ok: false, error: 'No valid albums' };
      if (albums.reduce((total, album) => total + album.images.length, 0) < countRawImages(input)) {
        return { ok: false, error: 'Some media entries are invalid' };
      }
      return { ok: true, data: { albums }, legacyAlbumsOnly: true };
    }

    if (!isRecord(input) || !Array.isArray(input.albums)) {
      return { ok: false, error: 'Invalid data format' };
    }

    const albums = normalizeAlbums(input.albums);
    if (input.albums.length > 0 && albums.length === 0) return { ok: false, error: 'No valid albums' };
    if (albums.reduce((total, album) => total + album.images.length, 0) < countRawImages(input.albums)) {
      return { ok: false, error: 'Some media entries are invalid' };
    }

    const data: ParsedBackup = { albums };
    const record = input as Record<string, unknown>;

    if (Array.isArray(record.folders)) {
      data.folders = normalizeFolders(record.folders);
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
      data.levelingData = normalizeLeveling(record.levelingData, DEFAULT_LEVELING);
    }
    if (typeof record.customFont === 'string') data.customFont = record.customFont;
    if (GRID_SIZES.includes(record.gridSize as GridSize)) data.gridSize = record.gridSize as GridSize;
    if (typeof record.themeName === 'string') data.themeName = record.themeName;
    if (record.mode === 'light' || record.mode === 'dark') data.mode = record.mode;
    if (typeof record.isDeluxe === 'boolean') data.isDeluxe = record.isDeluxe;
    if (record.albumShape === 'standard' || record.albumShape === 'square') data.albumShape = record.albumShape;
    if (record.spaceLayout === 'float' || record.spaceLayout === 'grid') data.spaceLayout = record.spaceLayout;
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

export const hasLocalLibraryData = (storage: Storage = window.localStorage): boolean => {
  const albums = readJson(storage, STORAGE_KEYS.albums, []);
  const folders = readJson(storage, STORAGE_KEYS.folders, []);
  return (Array.isArray(albums) && albums.length > 0) || (Array.isArray(folders) && folders.length > 0);
};

export const isSyncableStorageKey = (key: string): boolean =>
  BACKUP_FIELDS.some((field) => field.storageKeys.includes(key));
