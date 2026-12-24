import React, { useEffect, useMemo, useState } from 'react';
import type { CloudSyncApi } from './hooks/useCloudSync';
import { formatSyncTime, loadAuth, type CloudDevice } from './utils/cloud';
import {
  forgetRememberedAccount,
  getRememberedAccounts,
  logoutCurrentAccount,
  readCurrentIdentity,
  switchToAccount,
  switchToGuest,
} from './utils/accounts';
import WelcomeScreen from './WelcomeScreen';
import { CloseIcon } from './icons/CloseIcon';
import { PlusIcon } from './icons/PlusIcon';

interface AccountPanelProps {
  cloud?: CloudSyncApi;
}

const AccountPanel: React.FC<AccountPanelProps> = ({ cloud }) => {
  const identity = useMemo(() => readCurrentIdentity(), []);
  const fallbackAuth = useMemo(() => loadAuth(), []);
  const auth = cloud ? cloud.auth : fallbackAuth;
  const [accounts, setAccounts] = useState(() => getRememberedAccounts());
  const [modal, setModal] = useState<{ open: boolean; mode: 'login' | 'register'; username: string }>({
    open: false,
    mode: 'login',
    username: '',
  });
  const [message, setMessage] = useState('');
  const [devices, setDevices] = useState<CloudDevice[]>([]);
  const [devicesLoading, setDevicesLoading] = useState(false);
  const [devicesError, setDevicesError] = useState('');
  const [showAllDevices, setShowAllDevices] = useState(false);

  const authUserId = auth?.user.id || '';
  const loadDevices = async () => {
    if (!cloud || !auth) return;
    setDevicesLoading(true);
    setDevicesError('');
    try {
      const list = await cloud.listDevices();
      setDevices(list);
    } catch (error) {
      setDevicesError(error instanceof Error && error.message ? error.message : '读取登录设备失败');
    } finally {
      setDevicesLoading(false);
    }
  };

  useEffect(() => {
    if (!cloud || !authUserId) {
      setDevices([]);
      return;
    }
    void loadDevices();
  }, [authUserId, cloud?.auth?.accessToken]);

  const isAccount = identity.kind === 'account';
  const currentUsername = isAccount
    ? (identity.username || auth?.user.username || '账号')
    : '游客';

  const flushBeforeSwitch = async () => {
    if (!cloud) return;
    if (cloud.meta?.dirty && !cloud.isSyncing) {
      try {
        await cloud.pushNow();
      } catch {
        // Switching should still work offline; data stays in this account's local namespace.
      }
    }
  };

  const handleSwitch = async (userId: string) => {
    setMessage('');
    await flushBeforeSwitch();
    const result = switchToAccount(userId);
    if (!result.ok) {
      const account = accounts.find((item) => item.userId === userId);
      setModal({ open: true, mode: 'login', username: account?.username || '' });
      setMessage(result.error || '需要重新登录该账号');
    }
  };

  const handleSwitchGuest = async () => {
    setMessage('');
    await flushBeforeSwitch();
    switchToGuest();
  };

  const handleLogout = async () => {
    setMessage('');
    await flushBeforeSwitch();
    await logoutCurrentAccount();
  };

  const handleForget = async (userId: string) => {
    await forgetRememberedAccount(userId);
    setAccounts(getRememberedAccounts());
  };

  return (
    <section>
      <h3 className="ui-section-title">账号</h3>
      <div className="ui-card p-4 sm:p-5 space-y-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--background-alt)] text-sm font-semibold text-[var(--text-primary)]">
            {Array.from(currentUsername)[0]?.toUpperCase() || '时'}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-[var(--text-primary)]">{currentUsername}</p>
            <p className="mt-0.5 truncate text-[11px] text-[var(--text-secondary)]">
              {isAccount
                ? (auth ? '已登录 · 数据按账号独立保存并同步' : '本机账号 · 云端登录已失效')
                : '游客模式 · 数据仅保存在本机'}
            </p>
          </div>
          <span className="ui-chip shrink-0 !cursor-default">
            {isAccount ? '账号' : '游客'}
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setModal({ open: true, mode: 'login', username: '' })} className="ui-btn ui-btn-primary ui-btn-sm">
            <PlusIcon className="h-3.5 w-3.5" />
            添加账号
          </button>
          {isAccount && !auth && (
            <button
              type="button"
              onClick={() => setModal({ open: true, mode: 'login', username: identity.username || auth?.user.username || '' })}
              className="ui-btn ui-btn-primary ui-btn-sm"
            >
              重新登录
            </button>
          )}
          {isAccount && (
            <button type="button" onClick={() => { void handleSwitchGuest(); }} className="ui-btn ui-btn-secondary ui-btn-sm">
              切回游客
            </button>
          )}
          {isAccount && (
            <button type="button" onClick={() => { void handleLogout(); }} className="ui-btn ui-btn-danger ui-btn-sm">
              退出登录
            </button>
          )}
        </div>

        {accounts.length > 0 && (
          <div className="border-t border-[var(--border)] pt-3">
            <p className="mb-2 text-[11px] font-medium text-[var(--text-secondary)]">记住的账号</p>
            <div className="space-y-1.5">
              {accounts.map((account) => {
                const active = isAccount && identity.userId === account.userId;
                return (
                  <div key={account.userId} className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--background-alt)] px-3 py-2">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--card)] text-[11px] font-semibold text-[var(--text-primary)]">
                      {Array.from(account.username)[0]?.toUpperCase() || '账'}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-[var(--text-primary)]">{account.username}</p>
                      <p className="text-[10px] text-[var(--text-secondary)]">{active ? '当前使用中' : '独立数据空间'}</p>
                    </div>
                    {active ? (
                      <span className="rounded-full bg-app-primary-10 px-2 py-0.5 text-[10px] font-medium text-[var(--primary)]">当前</span>
                    ) : (
                      <button type="button" onClick={() => { void handleSwitch(account.userId); }} className="ui-btn ui-btn-secondary ui-btn-sm">
                        切换
                      </button>
                    )}
                    {!active && (
                      <button
                        type="button"
                        onClick={() => { void handleForget(account.userId); }}
                        className="ui-icon-btn !h-7 !w-7"
                        title="从列表移除"
                        aria-label={`移除 ${account.username}`}
                      >
                        <CloseIcon className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {auth && (
          <div className="border-t border-[var(--border)] pt-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="text-[11px] font-medium text-[var(--text-secondary)]">登录设备</p>
              <button
                type="button"
                onClick={() => { void loadDevices(); }}
                disabled={devicesLoading}
                className="ui-btn ui-btn-ghost ui-btn-sm !min-h-0 !px-2 !py-1 text-[11px]"
              >
                {devicesLoading ? '刷新中...' : '刷新'}
              </button>
            </div>
            {devicesError && <p className="mb-2 text-[11px] text-red-500">{devicesError}</p>}
            {devices.length === 0 && !devicesLoading ? (
              <p className="text-[11px] text-[var(--text-secondary)]">暂无登录设备记录</p>
            ) : (
              <div className="space-y-1.5">
                {(showAllDevices ? devices : devices.slice(0, 4)).map((device) => {
                  const isCurrent = !!cloud?.deviceId && device.deviceId === cloud.deviceId;
                  return (
                    <div key={device.deviceId} className="rounded-xl border border-[var(--border)] bg-[var(--background-alt)] px-3 py-2">
                      <div className="flex items-center justify-between gap-2">
                        <p className="min-w-0 truncate text-xs font-semibold text-[var(--text-primary)]">
                          {device.deviceName || '未知设备'}
                        </p>
                        {isCurrent && (
                          <span className="shrink-0 rounded-full bg-app-primary-10 px-2 py-0.5 text-[10px] font-medium text-[var(--primary)]">
                            当前设备
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[10px] leading-relaxed text-[var(--text-secondary)]">
                        最近登录 {formatSyncTime(device.lastLoginAt)} · 最近活跃 {formatSyncTime(device.lastSeenAt)}
                      </p>
                      <p className="text-[10px] text-[var(--text-secondary)]">
                        首次登录 {formatSyncTime(device.firstSeenAt)} · 登录 {device.loginCount} 次
                        {device.ip ? ` · IP ${device.ip}` : ''}
                      </p>
                    </div>
                  );
                })}
                {devices.length > 4 && (
                  <button
                    type="button"
                    onClick={() => setShowAllDevices((value) => !value)}
                    className="text-[11px] font-medium text-[var(--primary)]"
                  >
                    {showAllDevices ? '收起' : `展开全部 ${devices.length} 台设备`}
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {message && <p className="text-xs text-amber-600 dark:text-amber-400">{message}</p>}

        <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
          切换账号会加载该账号独立的本地数据与同步版本；切换前会自动尝试上传当前账号的未同步修改。
        </p>
      </div>

      {modal.open && (
        <div className="ui-modal-backdrop" onClick={() => setModal({ ...modal, open: false })}>
          <div className="ui-modal-panel max-w-md" onClick={(event) => event.stopPropagation()}>
            <div className="ui-modal-header">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">添加 / 登录账号</h2>
              <button type="button" className="ui-icon-btn" onClick={() => setModal({ ...modal, open: false })} aria-label="关闭">
                <CloseIcon className="h-5 w-5" />
              </button>
            </div>
            <div className="p-4 sm:p-5">
              {message && (
                <p className="mb-3 rounded-xl border border-amber-500/20 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-400">
                  {message}
                </p>
              )}
              <WelcomeScreen
                embedded
                initialMode={modal.mode}
                initialUsername={modal.username}
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

export default AccountPanel;
