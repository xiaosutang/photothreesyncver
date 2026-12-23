import React, { useRef, useState } from 'react';
import type { CloudSyncApi } from './hooks/useCloudSync';
import { formatSyncTime } from './utils/cloud';

interface CloudSyncPanelProps {
  cloud: CloudSyncApi;
}

const CloudSyncPanel: React.FC<CloudSyncPanelProps> = ({ cloud }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showImportPrompt, setShowImportPrompt] = useState(false);
  const [fileError, setFileError] = useState('');
  const importInputRef = useRef<HTMLInputElement>(null);

  const loggedIn = !!cloud.auth;
  const cloudRevision = cloud.status?.revision ?? cloud.meta?.baseRevision ?? 0;
  const dirty = !!cloud.meta?.dirty;

  const handleRegister = async () => {
    setFileError('');
    const ok = await cloud.register(username, password);
    if (ok) {
      setShowImportPrompt(true);
      setPassword('');
    }
  };

  const handleLogin = async () => {
    setFileError('');
    const ok = await cloud.login(username, password);
    if (ok) {
      setShowImportPrompt(false);
      setPassword('');
    }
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

  return (
    <section>
      <h3 className="text-lg font-semibold mb-3 text-[var(--text-secondary)] px-1">☁️ 云同步（Neon）</h3>
      <div className="bg-[var(--card)] p-4 rounded-xl shadow-sm space-y-4">
        {!loggedIn ? (
          <>
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              注册账号后，相册、图片/视频 URL、标签、文件夹、空间、回收站、资料、等级、主题和 WebDAV 配置都会同步到云端（WebDAV 密码不会上传）。首次注册可导入旧版 JSON 备份。
            </p>
            <div>
              <label className="block text-sm font-medium mb-1">用户名</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="2-32 位字母、数字、下划线或中文"
                autoComplete="username"
                className="w-full px-3 py-1.5 border border-[var(--border)] rounded-md bg-[var(--background-alt)] text-[var(--text-primary)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">密码</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="至少 6 位"
                autoComplete="current-password"
                className="w-full px-3 py-1.5 border border-[var(--border)] rounded-md bg-[var(--background-alt)] text-[var(--text-primary)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={handleLogin}
                disabled={cloud.isSyncing}
                className="w-full text-center px-4 py-2 bg-[var(--primary)] text-white font-medium rounded-lg text-sm disabled:opacity-50"
              >
                {cloud.isSyncing ? '请稍候...' : '登录'}
              </button>
              <button
                onClick={handleRegister}
                disabled={cloud.isSyncing}
                className="w-full text-center px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-lg text-sm disabled:opacity-50"
              >
                {cloud.isSyncing ? '请稍候...' : '注册新账号'}
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                  当前账号：{cloud.auth?.user.username}
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                  云端版本 r{cloudRevision} · 上次同步 {formatSyncTime(cloud.meta?.lastSyncedAt)}
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                  上次检查 {formatSyncTime(cloud.lastCheckedAt)} · 每 10 分钟自动检查
                </p>
              </div>
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${dirty ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400' : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'}`}>
                {dirty ? '有未同步修改' : '已同步'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => { void cloud.pushNow(); }}
                disabled={cloud.isSyncing}
                className="w-full text-center px-3 py-2 bg-[var(--primary)] text-white font-medium rounded-lg text-sm disabled:opacity-50"
              >
                {cloud.isSyncing ? '同步中...' : '立即同步'}
              </button>
              <button
                onClick={() => { void cloud.checkCloud(false); }}
                disabled={cloud.isSyncing}
                className="w-full text-center px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-medium rounded-lg text-sm disabled:opacity-50"
              >
                {cloud.isSyncing ? '检查中...' : '检查云端更新'}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => importInputRef.current?.click()}
                disabled={cloud.isSyncing}
                className="w-full text-center px-3 py-2 bg-slate-600 hover:bg-slate-700 text-white font-medium rounded-lg text-sm disabled:opacity-50"
              >
                导入 JSON 并上传
              </button>
              <button
                onClick={() => { void cloud.logout(); }}
                disabled={cloud.isSyncing}
                className="w-full text-center px-3 py-2 bg-[var(--background-alt)] border border-[var(--border)] text-[var(--text-primary)] font-medium rounded-lg text-sm disabled:opacity-50"
              >
                退出登录
              </button>
            </div>

            {showImportPrompt && (
              <div className="rounded-lg border border-[var(--primary)]/40 bg-[var(--background-alt)] p-3 space-y-2">
                <p className="text-xs font-medium text-[var(--text-primary)]">首次注册：导入旧版 JSON 备份并上传？</p>
                <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
                  选择旧版导出的完整备份 JSON 后，会把里面的全部数据写入本机并上传为云端第 1 版。也可以跳过，之后在下方“导入 JSON 并上传”或直接点“立即同步”。
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={() => importInputRef.current?.click()}
                    disabled={cloud.isSyncing}
                    className="flex-1 px-3 py-1.5 bg-indigo-600 text-white text-xs font-medium rounded-md disabled:opacity-50"
                  >
                    选择 JSON 文件
                  </button>
                  <button
                    onClick={() => setShowImportPrompt(false)}
                    className="px-3 py-1.5 bg-[var(--card)] border border-[var(--border)] text-xs rounded-md"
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

        {fileError && <p className="text-xs text-red-500">{fileError}</p>}
        {cloud.lastError && <p className="text-xs text-red-500">{cloud.lastError}</p>}
        {cloud.notice && <p className="text-xs text-emerald-600 dark:text-emerald-400">{cloud.notice}</p>}

        <p className="text-[10px] leading-relaxed text-[var(--text-secondary)]">
          图片和视频只保存 URL，不上传文件本体；本地改动会自动上传。若两台设备同时修改，会弹窗让你选择保留云端还是本机，覆盖前自动保存本地快照。
        </p>
      </div>
    </section>
  );
};

export default CloudSyncPanel;
