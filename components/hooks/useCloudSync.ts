import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AppBackupData, LevelingData } from '../../types';
import { calculateLevel, mergeLeveling } from '../utils/leveling';
import {
  applyBackupSnapshot,
  buildBackupSnapshot,
  hasLocalLibraryData,
  isSyncableStorageKey,
  parseBackupPayload,
  STORAGE_KEYS,
} from '../utils/backup';
import {
  ApiError,
  apiFetch,
  getDeviceName,
  getOrCreateDeviceId,
  loadAuth,
  loadSyncMeta,
  readError,
  resolveSyncBaseline,
  saveAuth,
  saveSyncMeta,
  type AuthState,
  type AuthUser,
  type CloudDevice,
  type CloudLibrary,
  type CloudStatus,
  type SyncConflict,
  type SyncMeta,
} from '../utils/cloud';
import { clearAccountSession, markSkipSplash, saveAccountSession } from '../utils/accounts';
import {
  compareSnapshots,
  summarizeSnapshot,
  type CloudCompareResult,
  type PushResultInfo,
} from '../utils/syncDiagnostics';

export interface CloudSyncApi {
  auth: AuthState | null;
  meta: SyncMeta | null;
  status: CloudStatus | null;
  isSyncing: boolean;
  initialCheckDone: boolean;
  lastCheckedAt: string | null;
  lastError: string;
  notice: string;
  conflict: SyncConflict | null;
  deviceId: string;
  lastPushResult: PushResultInfo | null;
  register: (username: string, password: string) => Promise<boolean>;
  login: (username: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
  pushNow: () => Promise<boolean>;
  checkCloud: (silent?: boolean) => Promise<void>;
  compareCloud: () => Promise<CloudCompareResult>;
  listDevices: () => Promise<CloudDevice[]>;
  importBackupAndPush: (raw: unknown) => Promise<boolean>;
  resolveConflict: (strategy: 'cloud' | 'local') => Promise<void>;
  dismissConflict: () => void;
  clearMessages: () => void;
}

const getErrorMessage = (error: unknown, fallback: string): string =>
  error instanceof Error && error.message ? error.message : fallback;

const snapshotContent = (snapshot: AppBackupData | null | undefined): string | null => {
  if (!snapshot) return null;
  const parsed = parseBackupPayload(snapshot);
  if (!parsed.ok) return null;
  return JSON.stringify(parsed.data);
};

const snapshotsEqual = (left: AppBackupData | null | undefined, right: AppBackupData | null | undefined): boolean => {
  const leftContent = snapshotContent(left);
  const rightContent = snapshotContent(right);
  return leftContent !== null && rightContent !== null && leftContent === rightContent;
};

const contentWithoutLeveling = (snapshot: AppBackupData | null | undefined): string | null => {
  if (!snapshot) return null;
  const parsed = parseBackupPayload(snapshot);
  if (!parsed.ok) return null;
  const { levelingData: _ignored, ...rest } = parsed.data;
  return JSON.stringify(rest);
};

const snapshotsEqualExceptLeveling = (
  left: AppBackupData | null | undefined,
  right: AppBackupData | null | undefined
): boolean => {
  const leftContent = contentWithoutLeveling(left);
  const rightContent = contentWithoutLeveling(right);
  return leftContent !== null && rightContent !== null && leftContent === rightContent;
};

const readLocalLeveling = (): LevelingData | null => {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.leveling);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed as LevelingData : null;
  } catch {
    return null;
  }
};

const writeLocalLeveling = (leveling: LevelingData): void => {
  try {
    window.localStorage.setItem(STORAGE_KEYS.leveling, JSON.stringify(leveling));
    window.dispatchEvent(new CustomEvent('gallery-local-change', { detail: { key: STORAGE_KEYS.leveling } }));
  } catch (error) {
    console.error('Failed to write merged leveling data', error);
  }
};

const AUTO_CHECK_INTERVAL_MS = 10 * 60 * 1000;
const PUSH_DEBOUNCE_MS = 300;
const PUSH_RETRY_MS = 500;

const saveLocalBackup = (): void => {
  try {
    window.localStorage.setItem(
      STORAGE_KEYS.localBackup,
      JSON.stringify(buildBackupSnapshot({ includeWebdav: true }))
    );
  } catch (error) {
    console.error('Failed to keep local backup before overwriting', error);
  }
};

export function useCloudSync(): CloudSyncApi {
  const [auth, setAuth] = useState<AuthState | null>(() => loadAuth());
  const [meta, setMetaState] = useState<SyncMeta | null>(() => loadSyncMeta());
  const [status, setStatus] = useState<CloudStatus | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [initialCheckDone, setInitialCheckDone] = useState(false);
  const [lastCheckedAt, setLastCheckedAt] = useState<string | null>(null);
  const [lastError, setLastError] = useState('');
  const [notice, setNotice] = useState('');
  const [conflict, setConflict] = useState<SyncConflict | null>(null);
  const [lastPushResult, setLastPushResult] = useState<PushResultInfo | null>(null);

  const deviceId = useMemo(() => getOrCreateDeviceId(), []);
  const authRef = useRef<AuthState | null>(auth);
  const metaRef = useRef<SyncMeta | null>(meta);
  const conflictRef = useRef<SyncConflict | null>(conflict);
  const busyRef = useRef(false);
  const applyingRef = useRef(false);
  const pushTimerRef = useRef<number | null>(null);
  const initialCheckedRef = useRef(false);
  const initialCheckDoneRef = useRef(false);
  const pendingPushRef = useRef(false);
  const refreshPromiseRef = useRef<Promise<AuthState | null> | null>(null);

  authRef.current = auth;
  metaRef.current = meta;
  conflictRef.current = conflict;

  const updateAuth = useCallback((next: AuthState | null) => {
    const previous = authRef.current;
    authRef.current = next;
    saveAuth(next);
    if (next) {
      saveAccountSession(next);
    } else if (previous) {
      clearAccountSession(previous.user.id);
    }
    setAuth(next);
  }, []);

  const updateMeta = useCallback((next: SyncMeta | null) => {
    metaRef.current = next;
    saveSyncMeta(next);
    setMetaState(next);
  }, []);

  const applyMergedLeveling = useCallback((cloudLeveling: LevelingData | null | undefined): LevelingData => {
    const localLeveling = readLocalLeveling();
    const merged = mergeLeveling(localLeveling, cloudLeveling);
    if (JSON.stringify(merged) !== JSON.stringify(localLeveling)) {
      applyingRef.current = true;
      try {
        writeLocalLeveling(merged);
      } finally {
        applyingRef.current = false;
      }
    }
    return merged;
  }, []);

  const refreshAuth = useCallback(async (): Promise<AuthState | null> => {
    if (refreshPromiseRef.current) return refreshPromiseRef.current;

    const execute = async (): Promise<AuthState | null> => {
      const memoryAuth = authRef.current;
      if (!memoryAuth?.refreshToken) return null;

      // Another tab may already have rotated the token while we waited for the lock.
      const storedBefore = loadAuth();
      if (storedBefore && storedBefore.user.id === memoryAuth.user.id && storedBefore.refreshToken !== memoryAuth.refreshToken) {
        updateAuth(storedBefore);
        return storedBefore;
      }
      const current = storedBefore && storedBefore.user.id === memoryAuth.user.id ? storedBefore : memoryAuth;
      const sentRefreshToken = current.refreshToken;

      try {
        const res = await apiFetch('/api/auth/refresh', {
          method: 'POST',
          body: JSON.stringify({ refreshToken: sentRefreshToken, deviceId, deviceName: getDeviceName() }),
        });
        if (!res.ok) {
          if (res.status === 401 || res.status === 403) {
            // Give another tab a brief moment to finish writing a rotated token before clearing auth.
            await new Promise((resolve) => window.setTimeout(resolve, 250));
            const latest = loadAuth();
            if (latest && latest.user.id === current.user.id && latest.refreshToken !== sentRefreshToken) {
              updateAuth(latest);
              return latest;
            }
            if (latest && latest.user.id !== current.user.id) {
              return null;
            }
            updateAuth(null);
            updateMeta(null);
          }
          return null;
        }
        const body = await res.json() as { user: AuthUser; accessToken: string; refreshToken: string };
        const next: AuthState = {
          user: body.user,
          accessToken: body.accessToken,
          refreshToken: body.refreshToken,
        };
        const latest = loadAuth();
        if (latest && latest.user.id !== next.user.id) {
          return null;
        }
        updateAuth(next);
        return next;
      } catch {
        return null;
      }
    };

    const lockManager = typeof navigator !== 'undefined'
      ? (navigator as Navigator & { locks?: { request: <T>(name: string, callback: () => Promise<T>) => Promise<T> } }).locks
      : undefined;
    const run = lockManager?.request
      ? lockManager.request('reverie-auth-refresh', execute)
      : execute();
    refreshPromiseRef.current = run;
    try {
      return await run;
    } finally {
      if (refreshPromiseRef.current === run) refreshPromiseRef.current = null;
    }
  }, [deviceId, updateAuth, updateMeta]);

  const authedFetch = useCallback(async (path: string, init: RequestInit = {}): Promise<Response> => {
    const current = authRef.current;
    if (!current) throw new ApiError('请先登录', 401, 'UNAUTHORIZED');
    const headers = new Headers(init.headers);
    headers.set('Authorization', `Bearer ${current.accessToken}`);
    let res = await apiFetch(path, { ...init, headers });
    if (res.status === 401) {
      const refreshed = await refreshAuth();
      if (!refreshed) throw new ApiError('登录已过期，请重新登录', 401, 'UNAUTHORIZED');
      if (refreshed.user.id !== current.user.id) {
        throw new ApiError('账号已切换，请刷新页面后重试', 401, 'ACCOUNT_CHANGED');
      }
      const retryHeaders = new Headers(init.headers);
      retryHeaders.set('Authorization', `Bearer ${refreshed.accessToken}`);
      res = await apiFetch(path, { ...init, headers: retryHeaders });
    }
    return res;
  }, [refreshAuth]);

  const withBusy = useCallback(async <T,>(task: () => Promise<T>): Promise<T | undefined> => {
    if (busyRef.current) return undefined;
    busyRef.current = true;
    setIsSyncing(true);
    try {
      return await task();
    } finally {
      busyRef.current = false;
      setIsSyncing(false);
    }
  }, []);

  const doPushSnapshot = useCallback(async (
    snapshot: AppBackupData,
    baseRevision: number,
    allowLevelMergeRetry = true
  ): Promise<'ok' | 'conflict' | 'error'> => {
    const current = authRef.current;
    if (!current) return 'error';
    const res = await authedFetch('/api/sync', {
      method: 'PUT',
      body: JSON.stringify({ baseRevision, data: snapshot, deviceId }),
    });

    if (res.status === 409) {
      const body = await res.json() as {
        serverRevision?: number;
        serverUpdatedAt?: string | null;
        serverData?: AppBackupData | null;
      };
      const serverRevision = body.serverRevision ?? 0;
      const serverData = body.serverData ?? null;
      if (serverData && snapshotsEqual(snapshot, serverData)) {
        updateMeta({
          userId: current.user.id,
          baseRevision: serverRevision,
          dirty: false,
          lastSyncedAt: new Date().toISOString(),
        });
        setStatus({
          revision: serverRevision,
          updatedAt: body.serverUpdatedAt ?? null,
          updatedByDevice: null,
          hasData: serverRevision > 0,
        });
        setLastError('');
        setLastPushResult({
          ok: true,
          message: `本地与云端数据一致，已静默同步到云端版本 r${serverRevision}`,
          at: new Date().toISOString(),
          fromRevision: baseRevision,
          toRevision: serverRevision,
        });
        return 'ok';
      }
      if (allowLevelMergeRetry && serverData && snapshotsEqualExceptLeveling(snapshot, serverData)) {
        const mergedLeveling = applyMergedLeveling(serverData.levelingData);
        const mergedSnapshot = { ...snapshot, levelingData: mergedLeveling };
        if (snapshotsEqual(mergedSnapshot, serverData)) {
          updateMeta({
            userId: current.user.id,
            baseRevision: serverRevision,
            dirty: false,
            lastSyncedAt: new Date().toISOString(),
          });
          setStatus({
            revision: serverRevision,
            updatedAt: body.serverUpdatedAt ?? null,
            updatedByDevice: null,
            hasData: serverRevision > 0,
          });
          setLastError('');
          setLastPushResult({
            ok: true,
            message: `已自动合并等级到云端版本 r${serverRevision}`,
            at: new Date().toISOString(),
            fromRevision: baseRevision,
            toRevision: serverRevision,
          });
          return 'ok';
        }
        const retried = await doPushSnapshot(mergedSnapshot, serverRevision, false);
        if (retried === 'ok') {
          setLastPushResult({
            ok: true,
            message: `已自动合并等级并上传到云端版本 r${metaRef.current?.baseRevision ?? serverRevision + 1}`,
            at: new Date().toISOString(),
            fromRevision: baseRevision,
            toRevision: metaRef.current?.baseRevision ?? serverRevision + 1,
          });
        }
        return retried;
      }
      setConflict({
        serverRevision,
        serverUpdatedAt: body.serverUpdatedAt ?? null,
        serverData,
        localData: snapshot,
        reason: 'push',
      });
      setLastPushResult({
        ok: false,
        message: `云端已有新版本 r${serverRevision}，需要选择保留云端还是本机`,
        at: new Date().toISOString(),
        fromRevision: baseRevision,
        toRevision: serverRevision,
      });
      return 'conflict';
    }

    if (!res.ok) {
      const error = await readError(res, '上传云端数据失败');
      setLastError(error.message);
      setLastPushResult({
        ok: false,
        message: error.message,
        at: new Date().toISOString(),
        fromRevision: baseRevision,
      });
      return 'error';
    }

    const body = await res.json() as { revision: number; updatedAt: string };
    updateMeta({
      userId: current.user.id,
      baseRevision: body.revision,
      dirty: false,
      lastSyncedAt: new Date().toISOString(),
    });
    setStatus({
      revision: body.revision,
      updatedAt: body.updatedAt,
      updatedByDevice: deviceId,
      hasData: body.revision > 0,
    });
    setLastError('');
    setLastPushResult({
      ok: true,
      message: `上传成功，云端版本 r${baseRevision} → r${body.revision}`,
      at: new Date().toISOString(),
      fromRevision: baseRevision,
      toRevision: body.revision,
    });
    return 'ok';
  }, [applyMergedLeveling, authedFetch, deviceId, updateMeta]);

  const doPush = useCallback(async (
    snapshot?: AppBackupData,
    baseRevisionOverride?: number
  ): Promise<'ok' | 'conflict' | 'error'> => {
    const current = authRef.current;
    if (!current) return 'error';
    const localMeta = metaRef.current;
    const baseRevision = baseRevisionOverride !== undefined
      ? baseRevisionOverride
      : (localMeta && localMeta.userId === current.user.id ? localMeta.baseRevision : 0);
    const payload = snapshot ?? buildBackupSnapshot({ includeWebdav: true });
    return doPushSnapshot(payload, baseRevision);
  }, [doPushSnapshot]);

  const pushNow = useCallback(async (): Promise<boolean> => {
    if (!authRef.current) {
      setLastError('请先登录');
      setLastPushResult({ ok: false, message: '请先登录', at: new Date().toISOString() });
      return false;
    }
    if (busyRef.current) {
      const message = '正在同步中，请稍候后重试';
      setNotice(message);
      setLastPushResult({ ok: false, message, at: new Date().toISOString() });
      return false;
    }
    const result = await withBusy(async () => {
      try {
        return await doPush();
      } catch (error) {
        const message = getErrorMessage(error, '同步失败');
        setLastError(message);
        setLastPushResult({ ok: false, message, at: new Date().toISOString() });
        return 'error' as const;
      }
    });
    if (result === 'ok') {
      const revision = metaRef.current?.baseRevision;
      setNotice(revision !== undefined ? `同步成功，云端版本 r${revision}` : '同步成功');
      return true;
    }
    if (result === undefined) {
      const message = '正在同步中，请稍候后重试';
      setNotice(message);
      setLastPushResult({ ok: false, message, at: new Date().toISOString() });
    }
    return false;
  }, [doPush, withBusy]);

  const fetchLibrary = useCallback(async (): Promise<CloudLibrary> => {
    const res = await authedFetch('/api/sync');
    if (!res.ok) throw await readError(res, '读取云端数据失败');
    return await res.json() as CloudLibrary;
  }, [authedFetch]);

  const compareCloud = useCallback(async (): Promise<CloudCompareResult> => {
    if (!authRef.current) throw new ApiError('请先登录', 401, 'UNAUTHORIZED');
    const lib = await fetchLibrary();
    const localSnapshot = buildBackupSnapshot({ includeWebdav: true });
    const localSummary = summarizeSnapshot(localSnapshot);
    if (!localSummary) throw new Error('本机数据解析失败，无法生成诊断信息');
    return {
      revision: lib.revision,
      updatedAt: lib.updatedAt,
      updatedByDevice: lib.updatedByDevice,
      hasData: !!lib.data,
      at: new Date().toISOString(),
      localSummary,
      cloudSummary: lib.data ? summarizeSnapshot(lib.data) : null,
      fields: compareSnapshots(localSnapshot, lib.data),
    };
  }, [fetchLibrary]);

  const listDevices = useCallback(async (): Promise<CloudDevice[]> => {
    const res = await authedFetch('/api/auth/devices');
    if (!res.ok) throw await readError(res, '读取登录设备失败');
    const body = await res.json() as { devices?: CloudDevice[] };
    return Array.isArray(body.devices) ? body.devices : [];
  }, [authedFetch]);

  const applyCloudData = useCallback(async (serverRevision: number, data: AppBackupData): Promise<void> => {
    const current = authRef.current;
    if (!current) throw new ApiError('请先登录', 401, 'UNAUTHORIZED');
    const parsed = parseBackupPayload(data);
    if (!parsed.ok) throw new Error(`云端数据格式异常：${'error' in parsed ? parsed.error : '格式错误'}`);
    saveLocalBackup();
    applyingRef.current = true;
    try {
      applyBackupSnapshot(parsed.data);
      updateMeta({
        userId: current.user.id,
        baseRevision: serverRevision,
        dirty: false,
        lastSyncedAt: new Date().toISOString(),
      });
      markSkipSplash();
      window.location.reload();
    } finally {
      applyingRef.current = false;
    }
  }, [updateMeta]);

  const checkCloud = useCallback(async (
    silent = false,
    options: { applyRemote?: boolean } = {}
  ): Promise<void> => {
    const allowRemoteApply = options.applyRemote ?? !silent;
    if (!authRef.current) {
      if (!silent) setLastError('请先登录');
      return;
    }
    await withBusy(async () => {
      if (!silent) {
        setLastError('');
        setNotice('');
      }
      try {
        const res = await authedFetch('/api/sync/status');
        if (!res.ok) throw await readError(res, '检查云端状态失败');
        const st = await res.json() as CloudStatus;
        setStatus(st);
        setLastCheckedAt(new Date().toISOString());

        const current = authRef.current;
        if (!current) return;
        const { baseRevision, dirty } = resolveSyncBaseline(
          metaRef.current,
          current.user.id,
          hasLocalLibraryData()
        );

        const cloudLeveling = st.levelingData ?? null;
        const localLevelingBefore = readLocalLeveling();
        const mergedLeveling = applyMergedLeveling(cloudLeveling);
        const localLevelingChanged = JSON.stringify(mergedLeveling) !== JSON.stringify(mergeLeveling(localLevelingBefore, null));
        const localHasMoreLeveling = !!cloudLeveling
          && JSON.stringify(mergedLeveling) !== JSON.stringify(mergeLeveling(cloudLeveling, null));

        if (st.revision > baseRevision) {
          const lib = await fetchLibrary();
          if (dirty) {
            const localSnapshot = buildBackupSnapshot({ includeWebdav: true });
            const mergedLocalSnapshot = {
              ...localSnapshot,
              levelingData: mergeLeveling(localSnapshot.levelingData, lib.data?.levelingData),
            };
            if (lib.data && snapshotsEqual(mergedLocalSnapshot, lib.data)) {
              updateMeta({
                userId: current.user.id,
                baseRevision: lib.revision,
                dirty: false,
                lastSyncedAt: new Date().toISOString(),
              });
              if (!silent) setNotice('本地与云端数据一致，已同步版本信息');
              return;
            }
            if (lib.data && snapshotsEqualExceptLeveling(mergedLocalSnapshot, lib.data)) {
              const result = await doPushSnapshot(mergedLocalSnapshot, lib.revision);
              if (result === 'ok' && !silent) {
                setNotice(`已自动合并等级并同步到云端版本 r${metaRef.current?.baseRevision ?? lib.revision + 1}`);
              }
              return;
            }
            setConflict({
              serverRevision: st.revision,
              serverUpdatedAt: st.updatedAt,
              serverData: lib.data,
              localData: mergedLocalSnapshot,
              reason: 'check',
            });
            if (!silent) setNotice('云端有新版本，本机也有未同步修改，请选择保留哪一份');
            return;
          }
          if (lib.data) {
            if (!allowRemoteApply) {
              setNotice('检测到云端有新版本，请手动点击“检查云端更新”应用');
              return;
            }
            const mergedCloudData = {
              ...lib.data,
              levelingData: mergeLeveling(lib.data.levelingData, localLevelingBefore),
            };
            await applyCloudData(lib.revision, mergedCloudData);
            return;
          }
          if (!silent) setNotice(`云端已是最新（版本 r${st.revision}）`);
          return;
        }

        if (st.revision === baseRevision) {
          if (dirty) {
            const result = await doPush();
            if (result === 'ok' && !silent) setNotice('本机修改已上传，云端已是最新');
            return;
          }
          if (localHasMoreLeveling) {
            const localSnapshot = buildBackupSnapshot({ includeWebdav: true });
            const mergedSnapshot = {
              ...localSnapshot,
              levelingData: mergeLeveling(localSnapshot.levelingData, cloudLeveling),
            };
            const result = await doPushSnapshot(mergedSnapshot, st.revision);
            if (result === 'ok' && !silent) {
              setNotice(`已把更高等级同步到云端（版本 r${metaRef.current?.baseRevision ?? st.revision + 1}）`);
            }
            return;
          }
          if (localLevelingChanged && cloudLeveling) {
            updateMeta({
              userId: current.user.id,
              baseRevision: st.revision,
              dirty: false,
              lastSyncedAt: new Date().toISOString(),
            });
            if (!silent) {
              const { level } = calculateLevel(mergedLeveling.totalXp);
              setNotice(`已合并云端更高等级（Lv.${level} · ${mergedLeveling.totalXp} XP）`);
            }
            return;
          }
          if (!silent) setNotice(`云端已是最新（版本 r${st.revision}）`);
          return;
        }

        if (dirty || localHasMoreLeveling) {
          const result = await doPush();
          if (result === 'ok' && !silent) setNotice('已重新同步到云端');
        }
      } catch (error) {
        if (!silent) setLastError(getErrorMessage(error, '检查云端更新失败'));
      }
    });
  }, [applyCloudData, applyMergedLeveling, authedFetch, doPush, doPushSnapshot, fetchLibrary, withBusy]);

  const syncAfterLogin = useCallback(async (): Promise<void> => {
    const res = await authedFetch('/api/sync/status');
    if (!res.ok) throw await readError(res, '检查云端状态失败');
    const st = await res.json() as CloudStatus;
    setStatus(st);
    setLastCheckedAt(new Date().toISOString());
    const current = authRef.current;
    if (!current) return;

    if (st.revision === 0) {
      if (hasLocalLibraryData()) {
        const shouldUpload = window.confirm('云端还没有数据，是否将本机现有数据上传到云端？');
        if (shouldUpload) {
          updateMeta({ userId: current.user.id, baseRevision: 0, dirty: true, lastSyncedAt: null });
          const snapshot = buildBackupSnapshot({ includeWebdav: true });
          const result = await doPushSnapshot(snapshot, 0);
          if (result === 'ok') setNotice('本机数据已上传到云端');
        } else {
          updateMeta({ userId: current.user.id, baseRevision: 0, dirty: false, lastSyncedAt: null });
          setNotice('登录成功，云端暂无数据');
        }
      } else {
        updateMeta({ userId: current.user.id, baseRevision: 0, dirty: false, lastSyncedAt: null });
        setNotice('登录成功，云端暂无数据');
      }
      return;
    }

    const lib = await fetchLibrary();
    if (hasLocalLibraryData()) {
      const localSnapshot = buildBackupSnapshot({ includeWebdav: true });
      setConflict({
        serverRevision: lib.revision,
        serverUpdatedAt: lib.updatedAt,
        serverData: lib.data,
        localData: {
          ...localSnapshot,
          levelingData: mergeLeveling(localSnapshot.levelingData, lib.data?.levelingData),
        },
        reason: 'login',
      });
    } else if (lib.data) {
      const mergedLeveling = mergeLeveling(lib.data.levelingData, readLocalLeveling());
      await applyCloudData(lib.revision, { ...lib.data, levelingData: mergedLeveling });
    } else {
      setNotice('云端版本存在但数据为空');
    }
  }, [applyCloudData, authedFetch, doPushSnapshot, fetchLibrary, updateMeta]);

  const register = useCallback(async (username: string, password: string): Promise<boolean> => {
    setLastError('');
    setNotice('');
    setConflict(null);
    const result = await withBusy(async () => {
      try {
        const res = await apiFetch('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({ username, password, deviceId, deviceName: getDeviceName() }),
        });
        if (!res.ok) {
          const error = await readError(res, '注册失败');
          setLastError(error.message);
          return false;
        }
        const body = await res.json() as { user: AuthUser; accessToken: string; refreshToken: string };
        const next: AuthState = {
          user: body.user,
          accessToken: body.accessToken,
          refreshToken: body.refreshToken,
        };
        updateAuth(next);
        updateMeta({ userId: body.user.id, baseRevision: 0, dirty: false, lastSyncedAt: null });
        setStatus({ revision: 0, updatedAt: null, updatedByDevice: null, hasData: false });
        setNotice('注册成功！可以导入旧版 JSON 备份，或直接同步本机数据');
        return true;
      } catch (error) {
        setLastError(getErrorMessage(error, '注册失败，请检查网络或服务地址'));
        return false;
      }
    });
    return result === true;
  }, [deviceId, updateAuth, updateMeta, withBusy]);

  const login = useCallback(async (username: string, password: string): Promise<boolean> => {
    setLastError('');
    setNotice('');
    setConflict(null);
    const result = await withBusy(async () => {
      try {
        const res = await apiFetch('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ username, password, deviceId, deviceName: getDeviceName() }),
        });
        if (!res.ok) {
          const error = await readError(res, '登录失败');
          setLastError(error.message);
          return false;
        }
        const body = await res.json() as { user: AuthUser; accessToken: string; refreshToken: string };
        const next: AuthState = {
          user: body.user,
          accessToken: body.accessToken,
          refreshToken: body.refreshToken,
        };
        updateAuth(next);
        updateMeta({ userId: body.user.id, baseRevision: 0, dirty: false, lastSyncedAt: null });
        await syncAfterLogin();
        return true;
      } catch (error) {
        setLastError(getErrorMessage(error, '登录失败，请检查网络或服务地址'));
        return false;
      }
    });
    return result === true;
  }, [deviceId, syncAfterLogin, updateAuth, updateMeta, withBusy]);

  const logout = useCallback(async (): Promise<void> => {
    const current = authRef.current;
    if (current?.refreshToken) {
      try {
        await apiFetch('/api/auth/logout', {
          method: 'POST',
          body: JSON.stringify({ refreshToken: current.refreshToken }),
        });
      } catch {
        // Local logout should still work when offline.
      }
    }
    updateAuth(null);
    updateMeta(null);
    setStatus(null);
    setConflict(null);
    setNotice('已退出登录，本地数据仍保留');
    setLastError('');
  }, [updateAuth, updateMeta]);

  const importBackupAndPush = useCallback(async (raw: unknown): Promise<boolean> => {
    const current = authRef.current;
    if (!current) {
      setLastError('请先登录或注册');
      return false;
    }
    setLastError('');
    setNotice('');
    const parsed = parseBackupPayload(raw);
    if (!parsed.ok) {
      setLastError('导入失败，文件格式不正确');
      return false;
    }
    saveLocalBackup();
    applyingRef.current = true;
    try {
      applyBackupSnapshot(parsed.data);
    } catch (error) {
      applyingRef.current = false;
      setLastError('写入本地数据失败，可能本地存储空间不足');
      return false;
    }
    applyingRef.current = false;

    const snapshot = buildBackupSnapshot({ includeWebdav: true });
    const localMeta = metaRef.current;
    const baseRevision = localMeta && localMeta.userId === current.user.id ? localMeta.baseRevision : 0;
    updateMeta({
      userId: current.user.id,
      baseRevision,
      dirty: true,
      lastSyncedAt: localMeta?.lastSyncedAt ?? null,
    });

    const result = await withBusy(async () => {
      try {
        return await doPushSnapshot(snapshot, baseRevision);
      } catch (error) {
        setLastError(getErrorMessage(error, '上传云端数据失败'));
        return 'error' as const;
      }
    });

    if (result === 'ok') {
      setNotice('导入并上传云端成功，正在刷新页面');
      markSkipSplash();
      window.location.reload();
      return true;
    }
    return false;
  }, [doPushSnapshot, updateMeta, withBusy]);

  const resolveConflict = useCallback(async (strategy: 'cloud' | 'local'): Promise<void> => {
    const currentConflict = conflictRef.current;
    if (!currentConflict || !authRef.current) return;

    if (strategy === 'cloud') {
      if (!currentConflict.serverData) {
        setLastError('云端没有可恢复的数据');
        setConflict(null);
        return;
      }
      try {
        setConflict(null);
        const mergedLeveling = mergeLeveling(
          currentConflict.serverData.levelingData,
          readLocalLeveling() ?? currentConflict.localData?.levelingData
        );
        await applyCloudData(currentConflict.serverRevision, {
          ...currentConflict.serverData,
          levelingData: mergedLeveling,
        });
      } catch (error) {
        setLastError(getErrorMessage(error, '应用云端数据失败'));
      }
      return;
    }

    const mergedLocalData = {
      ...currentConflict.localData,
      levelingData: mergeLeveling(
        currentConflict.localData.levelingData,
        currentConflict.serverData?.levelingData
      ),
    };

    const result = await withBusy(async () => {
      setLastError('');
      try {
        return await doPushSnapshot(mergedLocalData, currentConflict.serverRevision);
      } catch (error) {
        setLastError(getErrorMessage(error, '覆盖云端失败'));
        return 'error' as const;
      }
    });

    if (result === 'ok') {
      setConflict(null);
      setNotice('已用本机数据覆盖云端');
      markSkipSplash();
      window.location.reload();
    }
  }, [applyCloudData, doPushSnapshot, withBusy]);

  const dismissConflict = useCallback(() => setConflict(null), []);
  const clearMessages = useCallback(() => {
    setLastError('');
    setNotice('');
  }, []);

  const markDirtyForCurrentUser = useCallback(() => {
    const current = authRef.current;
    if (!current) return;
    const localMeta = metaRef.current;
    if (!localMeta || localMeta.userId !== current.user.id) {
      updateMeta({
        userId: current.user.id,
        baseRevision: 0,
        dirty: true,
        lastSyncedAt: null,
      });
    } else if (!localMeta.dirty) {
      updateMeta({ ...localMeta, dirty: true });
    }
  }, [updateMeta]);

  const schedulePush = useCallback(() => {
    if (!authRef.current) return;
    markDirtyForCurrentUser();

    if (pushTimerRef.current !== null) {
      window.clearTimeout(pushTimerRef.current);
    }
    const attempt = () => {
      pushTimerRef.current = null;
      if (!authRef.current || conflictRef.current) return;
      if (busyRef.current) {
        pushTimerRef.current = window.setTimeout(attempt, PUSH_RETRY_MS);
        return;
      }
      void pushNow();
    };
    pushTimerRef.current = window.setTimeout(attempt, PUSH_DEBOUNCE_MS);
  }, [markDirtyForCurrentUser, pushNow]);

  useEffect(() => {
    const handleLocalChange = (event: Event) => {
      if (applyingRef.current) return;
      const detail = (event as CustomEvent<{ key?: string; fromStorage?: boolean }>).detail;
      if (!detail?.key || detail.fromStorage || !isSyncableStorageKey(detail.key)) return;
      if (!initialCheckDoneRef.current) {
        markDirtyForCurrentUser();
        pendingPushRef.current = true;
        return;
      }
      schedulePush();
    };
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEYS.syncMeta) return;
      const nextMeta = loadSyncMeta();
      metaRef.current = nextMeta;
      setMetaState(nextMeta);
    };
    window.addEventListener('gallery-local-change', handleLocalChange);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('gallery-local-change', handleLocalChange);
      window.removeEventListener('storage', handleStorage);
      if (pushTimerRef.current !== null) {
        window.clearTimeout(pushTimerRef.current);
        pushTimerRef.current = null;
      }
    };
  }, [markDirtyForCurrentUser, schedulePush]);

  useEffect(() => {
    if (initialCheckedRef.current) return;
    initialCheckedRef.current = true;
    if (!authRef.current) {
      initialCheckDoneRef.current = true;
      setInitialCheckDone(true);
      return;
    }
    void checkCloud(true, { applyRemote: true }).finally(() => {
      initialCheckDoneRef.current = true;
      setInitialCheckDone(true);
      if (pendingPushRef.current) {
        pendingPushRef.current = false;
        if (authRef.current && !conflictRef.current && metaRef.current?.dirty) schedulePush();
      }
    });
  }, [checkCloud, schedulePush]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!authRef.current || busyRef.current || conflictRef.current) return;
      if (document.visibilityState === 'hidden') return;
      void checkCloud(true, { applyRemote: false });
    }, AUTO_CHECK_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [checkCloud]);

  return {
    auth,
    meta,
    status,
    isSyncing,
    initialCheckDone,
    lastCheckedAt,
    lastError,
    notice,
    conflict,
    deviceId,
    lastPushResult,
    register,
    login,
    logout,
    pushNow,
    checkCloud,
    compareCloud,
    listDevices,
    importBackupAndPush,
    resolveConflict,
    dismissConflict,
    clearMessages,
  };
}
