import {
  apiFetch,
  getDeviceName,
  getOrCreateDeviceId,
  loadAuth,
  readError,
  saveAuth,
  type AuthState,
} from './cloud';
import { STORAGE_KEYS, getAccountSyncMetaKey, hasLocalDataForAccount, type StoredIdentity } from './backup';

export interface RememberedAccount {
  userId: string;
  username: string;
}

export interface AccountActionResult {
  ok: boolean;
  error?: string;
}

const SKIP_SPLASH_KEY = 'gallery-skip-splash-once';

export const ensureAccountSyncMeta = (userId: string): void => {
  try {
    const metaKey = getAccountSyncMetaKey(userId);
    const raw = window.localStorage.getItem(metaKey);
    if (raw !== null) {
      try {
        const parsed = JSON.parse(raw) as {
          userId?: unknown;
          baseRevision?: unknown;
          dirty?: unknown;
          lastSyncedAt?: unknown;
        };
        if (
          parsed
          && parsed.userId === userId
          && typeof parsed.baseRevision === 'number'
          && Number.isFinite(parsed.baseRevision)
          && typeof parsed.dirty === 'boolean'
        ) {
          if (parsed.baseRevision === 0 && parsed.dirty === false && hasLocalDataForAccount(userId)) {
            window.localStorage.setItem(metaKey, JSON.stringify({
              userId,
              baseRevision: 0,
              dirty: true,
              lastSyncedAt: typeof parsed.lastSyncedAt === 'string' ? parsed.lastSyncedAt : null,
            }));
          }
          return;
        }
      } catch {
        // Rebuild invalid metadata below.
      }
    }
    const hasLocalData = hasLocalDataForAccount(userId);
    window.localStorage.setItem(metaKey, JSON.stringify({
      userId,
      baseRevision: 0,
      dirty: hasLocalData,
      lastSyncedAt: null,
    }));
  } catch (error) {
    console.error('Failed to rebuild sync meta for account', error);
  }
};

const safeParse = <T,>(raw: string | null): T | null => {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
};

export const markSkipSplash = (): void => {
  try {
    window.sessionStorage.setItem(SKIP_SPLASH_KEY, '1');
  } catch {
    // ignore
  }
};

export const consumeSkipSplash = (): boolean => {
  try {
    const flag = window.sessionStorage.getItem(SKIP_SPLASH_KEY) === '1';
    if (flag) window.sessionStorage.removeItem(SKIP_SPLASH_KEY);
    return flag;
  } catch {
    return false;
  }
};

export const reloadWithoutSplash = (): void => {
  markSkipSplash();
  window.location.reload();
};

export const readCurrentIdentity = (): StoredIdentity => {
  const stored = safeParse<StoredIdentity>(window.localStorage.getItem(STORAGE_KEYS.identity));
  if (stored && (stored.kind === 'guest' || (stored.kind === 'account' && stored.userId))) {
    return { ...stored, onboarded: stored.onboarded !== false };
  }
  return { kind: 'guest', onboarded: false };
};

const writeIdentity = (identity: StoredIdentity): void => {
  window.localStorage.setItem(STORAGE_KEYS.identity, JSON.stringify(identity));
};

export const getRememberedAccounts = (): RememberedAccount[] => {
  const raw = safeParse<{ accounts?: RememberedAccount[] }>(window.localStorage.getItem(STORAGE_KEYS.accountRegistry));
  if (!raw || !Array.isArray(raw.accounts)) return [];
  return raw.accounts.filter((account) => account && typeof account.userId === 'string' && typeof account.username === 'string');
};

const writeRememberedAccounts = (accounts: RememberedAccount[]): void => {
  window.localStorage.setItem(STORAGE_KEYS.accountRegistry, JSON.stringify({ accounts }));
};

const rememberAccount = (userId: string, username: string): void => {
  const accounts = getRememberedAccounts().filter((account) => account.userId !== userId);
  accounts.unshift({ userId, username });
  writeRememberedAccounts(accounts);
};

export const forgetRememberedAccount = async (userId: string): Promise<void> => {
  const sessions = readSessions();
  const session = sessions[userId];
  if (session?.refreshToken) {
    try {
      await apiFetch('/api/auth/logout', {
        method: 'POST',
        body: JSON.stringify({ refreshToken: session.refreshToken }),
      });
    } catch {
      // Local removal should still work when offline.
    }
  }
  writeRememberedAccounts(getRememberedAccounts().filter((account) => account.userId !== userId));
  const latestSessions = readSessions();
  if (latestSessions[userId]) {
    delete latestSessions[userId];
    writeSessions(latestSessions);
  }
};

const readSessions = (): Record<string, AuthState> => {
  const raw = safeParse<Record<string, AuthState>>(window.localStorage.getItem(STORAGE_KEYS.accountSessions));
  return raw && typeof raw === 'object' ? raw : {};
};

const writeSessions = (sessions: Record<string, AuthState>): void => {
  window.localStorage.setItem(STORAGE_KEYS.accountSessions, JSON.stringify(sessions));
};

const rememberSession = (auth: AuthState): void => {
  const sessions = readSessions();
  sessions[auth.user.id] = auth;
  writeSessions(sessions);
};

const clearRememberedSession = (userId: string): void => {
  const sessions = readSessions();
  if (!sessions[userId]) return;
  delete sessions[userId];
  writeSessions(sessions);
};

export const saveAccountSession = rememberSession;
export const clearAccountSession = clearRememberedSession;

const getErrorMessage = (error: unknown, fallback: string): string =>
  error instanceof Error && error.message ? error.message : fallback;

const postCredentials = async (
  path: string,
  username: string,
  password: string,
  fallbackError: string
): Promise<{ ok: true; auth: AuthState } | { ok: false; error: string }> => {
  try {
    const res = await apiFetch(path, {
      method: 'POST',
      body: JSON.stringify({
        username,
        password,
        deviceId: getOrCreateDeviceId(),
        deviceName: getDeviceName(),
      }),
    });
    if (!res.ok) {
      const error = await readError(res, fallbackError);
      return { ok: false, error: error.message };
    }
    const body = await res.json() as { user: AuthState['user']; accessToken: string; refreshToken: string };
    return {
      ok: true,
      auth: {
        user: body.user,
        accessToken: body.accessToken,
        refreshToken: body.refreshToken,
      },
    };
  } catch (error) {
    return { ok: false, error: getErrorMessage(error, `${fallbackError}，请检查网络或服务地址`) };
  }
};

export const loginAndSwitch = async (username: string, password: string): Promise<AccountActionResult> => {
  const result = await postCredentials('/api/auth/login', username.trim(), password, '登录失败');
  if (!result.ok) return result;
  saveAuth(result.auth);
  rememberSession(result.auth);
  rememberAccount(result.auth.user.id, result.auth.user.username);
  writeIdentity({
    kind: 'account',
    userId: result.auth.user.id,
    username: result.auth.user.username,
    onboarded: true,
  });
  ensureAccountSyncMeta(result.auth.user.id);
  reloadWithoutSplash();
  return { ok: true };
};

export const registerAndSwitch = async (username: string, password: string): Promise<AccountActionResult> => {
  const result = await postCredentials('/api/auth/register', username.trim(), password, '注册失败');
  if (!result.ok) return result;
  saveAuth(result.auth);
  rememberSession(result.auth);
  rememberAccount(result.auth.user.id, result.auth.user.username);
  writeIdentity({
    kind: 'account',
    userId: result.auth.user.id,
    username: result.auth.user.username,
    onboarded: true,
  });
  ensureAccountSyncMeta(result.auth.user.id);
  try {
    window.sessionStorage.setItem('gallery-post-register', '1');
  } catch {
    // ignore
  }
  reloadWithoutSplash();
  return { ok: true };
};

export const enterGuestMode = (): boolean => {
  const current = readCurrentIdentity();
  writeIdentity({ kind: 'guest', onboarded: true });
  window.localStorage.removeItem(STORAGE_KEYS.auth);
  const needsReload = current.kind === 'account';
  if (needsReload) reloadWithoutSplash();
  return needsReload;
};

export const switchToGuest = (): void => {
  const current = readCurrentIdentity();
  writeIdentity({ kind: 'guest', onboarded: true });
  window.localStorage.removeItem(STORAGE_KEYS.auth);
  if (current.kind === 'account') reloadWithoutSplash();
};

export const switchToAccount = (userId: string): AccountActionResult => {
  const current = readCurrentIdentity();
  if (current.kind === 'account' && current.userId === userId) {
    return { ok: true };
  }
  const account = getRememberedAccounts().find((item) => item.userId === userId);
  const session = readSessions()[userId];
  if (!account || !session) {
    return { ok: false, error: '需要重新登录该账号后才能切换' };
  }
  saveAuth(session);
  writeIdentity({ kind: 'account', userId: account.userId, username: account.username, onboarded: true });
  ensureAccountSyncMeta(account.userId);
  reloadWithoutSplash();
  return { ok: true };
};

export const logoutCurrentAccount = async (): Promise<void> => {
  const currentAuth = loadAuth();
  if (currentAuth?.refreshToken) {
    try {
      await apiFetch('/api/auth/logout', {
        method: 'POST',
        body: JSON.stringify({ refreshToken: currentAuth.refreshToken }),
      });
    } catch {
      // Local logout should still work when offline.
    }
    clearRememberedSession(currentAuth.user.id);
  }
  window.localStorage.removeItem(STORAGE_KEYS.auth);
  const current = readCurrentIdentity();
  writeIdentity({ kind: 'guest', onboarded: true });
  if (current.kind === 'account') {
    reloadWithoutSplash();
  }
};
