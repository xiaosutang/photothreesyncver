import React, { useEffect, useRef, useState } from 'react';
import type { CloudSyncApi } from './hooks/useCloudSync';
import { formatSyncTime } from './utils/cloud';
import { loginAndSwitch, logoutCurrentAccount, registerAndSwitch } from './utils/accounts';
import SyncDiagnostics from './SyncDiagnostics';

interface CloudSyncPanelProps {
  cloud: CloudSyncApi;
}

const CloudSyncPanel: React.FC<CloudSyncPanelProps> = ({ cloud }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [showImportPrompt, setShowImportPrompt] = useState(false);
  const [fileError, setFileError] = useState('');
  const importInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      if (window.sessionStorage.getItem('gallery-post-register') === '1') {
        window.sessionStorage.removeItem('gallery-post-register');
        setShowImportPrompt(true);
      }
    } catch {
      // ignore
    }
  }, []);

  const loggedIn = !!cloud.auth;
  const cloudRevision = cloud.status?.revision ?? cloud.meta?.baseRevision ?? 0;
  const dirty = !!cloud.meta?.dirty;

  const handleRegister = async () => {
    if (busy) return;
    setActionError('');
    setFileError('');
    setBusy(true);
    const result = await registerAndSwitch(username, password);
    if (!result.ok) {
      setActionError(result.error || '注册失败');
      setBusy(false);
      return;
    }
    setPassword('');
  };

  const handleLogin = async () => {
    if (busy) return;
    setActionError('');
    setFileError('');
    setBusy(true);
    const result = await loginAndSwitch(username, password);
    if (!result.ok) {
      setActionError(result.error || '登录失败');
      setBusy(false);
      return;
    }
    setPassword('');
  };

  const handleImportFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setFileError('');
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      await cloud.importBackupAndPush(parsed);
    } catch (error) {
      console.error('Failed to read import file', error);
      setFileError('读取 JSON 文件失败，请确认文件是有效的备份 JSON。');
    }
  };

  const handleLogout = async () => {
    if (busy) return;
    setActionError('');
    setBusy(true);
    await logoutCurrentAccount();
  };

  const disabled = busy || cloud.isSyncing;

  return (
    <section>
      <h3 className="ui-section-title">云同步</h3>
      <div className="ui-card space-y-4 p-4 sm:p-5">
        {!loggedIn ? (
          <>
            <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
              注册或登录账号后，相册、图片/视频 URL、标签、文件夹、空间、回收站、资料、等级、主题和 WebDAV 配置都会同步到云端（WebDAV 密码不会上传）。登录会自动切换到该账号的独立本地数据空间。
            </p>
            <div>
              <label htmlFor="sync-username" className="ui-label">用户名</label>
              <input
                id="sync-username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="2-32 位字母、数字、下划线或中文"
                autoComplete="username"
                className="ui-input"
              />
            </div>
            <div>
              <label htmlFor="sync-password" className="ui-label">密码</label>
              <input
                id="sync-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="至少 6 位"
                autoComplete="current-password"
                className="ui-input"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button type="button" onClick={handleLogin} disabled={disabled} className="ui-btn ui-btn-primary w-full">
                {disabled ? '请稍候...' : '登录'}
              </button>
              <button type="button" onClick={handleRegister} disabled={disabled} className="ui-btn ui-btn-secondary w-full">
                {disabled ? '请稍候...' : '注册新账号'}
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                  当前账号：{cloud.auth?.user.username}
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                  云端版本 r{cloudRevision} · 上次同步 {formatSyncTime(cloud.meta?.lastSyncedAt)}
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                  上次检查 {formatSyncTime(cloud.lastCheckedAt)} · 每 10 分钟自动检查
                </p>
              </div>
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                  dirty
                    ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                    : 'bg-[var(--background-alt)] text-[var(--text-secondary)]'
                }`}
              >
                {dirty ? '有未同步修改' : '已同步'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => { void cloud.pushNow(); }}
                disabled={disabled}
                className="ui-btn ui-btn-primary w-full"
              >
                {cloud.isSyncing ? '同步中...' : '立即同步'}
              </button>
              <button
                type="button"
                onClick={() => { void cloud.checkCloud(false); }}
                disabled={disabled}
                className="ui-btn ui-btn-secondary w-full"
              >
                {cloud.isSyncing ? '检查中...' : '检查云端更新'}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => importInputRef.current?.click()}
                disabled={disabled}
                className="ui-btn ui-btn-secondary w-full"
              >
                导入 JSON 并上传
              </button>
              <button
                type="button"
                onClick={() => { void handleLogout(); }}
                disabled={disabled}
                className="ui-btn ui-btn-ghost w-full"
              >
                退出登录
              </button>
            </div>

            {showImportPrompt && (
              <div className="space-y-2 rounded-xl border border-app-primary-30 bg-app-primary-5 p-3">
                <p className="text-xs font-medium text-[var(--text-primary)]">首次注册：导入旧版 JSON 备份并上传？</p>
                <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
                  选择旧版导出的完整备份 JSON 后，会把里面的全部数据写入当前账号并上传为云端第 1 版。也可以跳过，之后在下方“导入 JSON 并上传”或直接点“立即同步”。
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => importInputRef.current?.click()}
                    disabled={disabled}
                    className="ui-btn ui-btn-primary ui-btn-sm flex-1"
                  >
                    选择 JSON 文件
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowImportPrompt(false)}
                    className="ui-btn ui-btn-secondary ui-btn-sm"
                  >
                    跳过
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        <input
          type="file"
          accept=".json,application/json"
          ref={importInputRef}
          onChange={handleImportFile}
          className="hidden"
        />

        {(fileError || actionError || cloud.lastError) && (
          <p className="text-xs text-red-500">{fileError || actionError || cloud.lastError}</p>
        )}
        {cloud.notice && <p className="text-xs text-[var(--text-secondary)]">{cloud.notice}</p>}

        {loggedIn && <SyncDiagnostics cloud={cloud} />}

        <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
          图片和视频只保存 URL，不上传文件本体；本地改动约 0.3 秒合并后自动上传。若两台设备同时修改，会弹窗让你选择保留云端还是本机，覆盖前自动保存本地快照。切换账号请在「我的」页面的账号面板中操作。
        </p>
      </div>
    </section>
  );
};

export default CloudSyncPanel;
