import type { AppBackupData, LevelingData } from '../../types';
import { STORAGE_KEYS } from './backup';

export interface AuthUser {
  id: string;
  username: string;
}

export interface AuthState {
  user: AuthUser;
  accessToken: string;
  refreshToken: string;
}

export interface SyncMeta {
  userId: string;
  baseRevision: number;
  dirty: boolean;
  lastSyncedAt: string | null;
}

export const resolveSyncBaseline = (
  meta: SyncMeta | null,
  userId: string,
  hasLocalData: boolean
): { sameUser: boolean; baseRevision: number; dirty: boolean } => {
  const sameUser = !!meta && meta.userId === userId;
  return {
    sameUser,
    baseRevision: sameUser ? meta!.baseRevision : 0,
    dirty: sameUser ? meta!.dirty : hasLocalData,
  };
};

export const buildPostPushSyncMeta = (
  userId: string,
  revision: number,
  pushedVersion: number,
  currentVersion: number,
  syncedAt: string
): SyncMeta => ({
  userId,
  baseRevision: revision,
  dirty: currentVersion !== pushedVersion,
  lastSyncedAt: syncedAt,
});

export const hasPendingLocalChange = (
  dirty: boolean,
  checkVersion: number,
  currentVersion: number
): boolean => dirty || currentVersion !== checkVersion;

export interface CloudStatus {
  revision: number;
  updatedAt: string | null;
  updatedByDevice: string | null;
  hasData: boolean;
  levelingData?: LevelingData | null;
}

export interface CloudDevice {
  deviceId: string;
  deviceName: string;
  userAgent: string;
  ip: string;
  firstSeenAt: string;
  lastLoginAt: string;
  lastSeenAt: string;
  loginCount: number;
}

export const getDeviceName = (): string => {
  if (typeof navigator === 'undefined') return '未知设备';
  const ua = navigator.userAgent || '';
  const platform = (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform
    || navigator.platform
    || '';
  let os = '未知系统';
  if (/iPhone|iPad|iPod/i.test(ua) || /iPhone|iPad|iPod/i.test(platform)) os = 'iOS';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/Win/i.test(ua) || /Win/i.test(platform)) os = 'Windows';
  else if (/Mac/i.test(ua) || /Mac/i.test(platform)) os = 'macOS';
  else if (/Linux/i.test(ua) || /Linux/i.test(platform)) os = 'Linux';

  let browser = '浏览器';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/OPR\//i.test(ua)) browser = 'Opera';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';
  else if (/Chrome\//i.test(ua)) browser = 'Chrome';
  else if (/Safari\//i.test(ua)) browser = 'Safari';

  return `${browser} · ${os}`;
};

export interface CloudLibrary {
  revision: number;
  updatedAt: string | null;
  updatedByDevice: string | null;
  data: AppBackupData | null;
}

export interface SyncConflict {
  serverRevision: number;
  serverUpdatedAt: string | null;
  serverData: AppBackupData | null;
  localData: AppBackupData;
  reason: 'push' | 'check' | 'login';
}

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status = 0, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export const getApiBase = (): string => {
  const base = (import.meta.env.VITE_API_BASE_URL as string | undefined) || '';
  return base.replace(/\/+$/, '');
};

export const apiFetch = (path: string, init: RequestInit = {}): Promise<Response> => {
  const headers = new Headers(init.headers);
  if (init.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(`${getApiBase()}${path}`, { ...init, headers });
};

export const readError = async (response: Response, fallback: string): Promise<ApiError> => {
  try {
    const body = await response.json() as { error?: string; code?: string };
    return new ApiError(body.error || fallback, response.status, body.code);
  } catch {
    return new ApiError(fallback, response.status);
  }
};

const safeParse = <T>(raw: string | null): T | null => {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
};

export const loadAuth = (): AuthState | null => {
  const value = safeParse<AuthState>(window.localStorage.getItem(STORAGE_KEYS.auth));
  if (!value || !value.accessToken || !value.refreshToken || !value.user?.id) return null;
  return value;
};

export const saveAuth = (auth: AuthState | null): void => {
  if (!auth) {
    window.localStorage.removeItem(STORAGE_KEYS.auth);
    return;
  }
  window.localStorage.setItem(STORAGE_KEYS.auth, JSON.stringify(auth));
};

export const loadSyncMeta = (): SyncMeta | null => {
  const value = safeParse<SyncMeta>(window.localStorage.getItem(STORAGE_KEYS.syncMeta));
  if (!value || typeof value.userId !== 'string') return null;
  return {
    userId: value.userId,
    baseRevision: Number.isFinite(value.baseRevision) ? value.baseRevision : 0,
    dirty: value.dirty === true,
    lastSyncedAt: typeof value.lastSyncedAt === 'string' ? value.lastSyncedAt : null,
  };
};

export const saveSyncMeta = (meta: SyncMeta | null): void => {
  if (!meta) {
    window.localStorage.removeItem(STORAGE_KEYS.syncMeta);
    return;
  }
  window.localStorage.setItem(STORAGE_KEYS.syncMeta, JSON.stringify(meta));
};

export const getOrCreateDeviceId = (): string => {
  const existing = window.localStorage.getItem(STORAGE_KEYS.deviceId);
  if (existing) {
    try {
      const parsed = JSON.parse(existing);
      if (typeof parsed === 'string' && parsed) return parsed;
    } catch {
      if (existing.trim()) return existing.trim();
    }
  }
  const id = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `device-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  window.localStorage.setItem(STORAGE_KEYS.deviceId, JSON.stringify(id));
  return id;
};

export const formatSyncTime = (iso: string | null | undefined): string => {
  if (!iso) return '从未';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '未知';
  return date.toLocaleString();
};
