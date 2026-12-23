import React, { useEffect, useState } from 'react';
import { CloseIcon } from './icons/CloseIcon';
import { enterGuestMode, loginAndSwitch, registerAndSwitch } from './utils/accounts';

interface WelcomeScreenProps {
  embedded?: boolean;
  initialMode?: 'login' | 'register';
  initialUsername?: string;
  onGuestEnter?: () => void;
  onClose?: () => void;
}

const WelcomeScreen: React.FC<WelcomeScreenProps> = ({
  embedded = false,
  initialMode = 'login',
  initialUsername = '',
  onGuestEnter,
  onClose,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [username, setUsername] = useState(initialUsername);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    setUsername(initialUsername);
  }, [initialUsername]);

  const switchMode = (next: 'login' | 'register') => {
    setMode(next);
    setError('');
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setError('');
    const trimmedUsername = username.trim();
    if (!trimmedUsername) {
      setError('请输入用户名');
      return;
    }
    if (password.length < 6) {
      setError('密码至少 6 位');
      return;
    }
    setBusy(true);
    const result = mode === 'login'
      ? await loginAndSwitch(trimmedUsername, password)
      : await registerAndSwitch(trimmedUsername, password);
    if (!result.ok) {
      setError(result.error || (mode === 'login' ? '登录失败' : '注册失败'));
      setBusy(false);
    }
  };

  const handleGuest = () => {
    setError('');
    const reloading = enterGuestMode();
    if (!reloading) onGuestEnter?.();
  };

  const form = (
    <div className={`${embedded ? '' : 'ui-card p-6 sm:p-8'} w-full`}>
      {!embedded && (
        <div className="mb-6 flex items-center justify-between">
          <div>
            <p className="text-[10px] font-medium uppercase tracking-[0.42em] text-[var(--text-secondary)]">Reverie</p>
            <h2 className="mt-1 font-serif text-2xl text-[var(--text-primary)]">开始你的时光集</h2>
          </div>
          <div className="ui-segment">
            <button
              type="button"
              className={`ui-segment-btn ${mode === 'login' ? 'ui-segment-btn-active' : ''}`}
              onClick={() => switchMode('login')}
            >
              登录
            </button>
            <button
              type="button"
              className={`ui-segment-btn ${mode === 'register' ? 'ui-segment-btn-active' : ''}`}
              onClick={() => switchMode('register')}
            >
              注册
            </button>
          </div>
        </div>
      )}

      {embedded && (
        <div className="mb-5 flex items-center justify-between">
          <div className="ui-segment">
            <button
              type="button"
              className={`ui-segment-btn ${mode === 'login' ? 'ui-segment-btn-active' : ''}`}
              onClick={() => switchMode('login')}
            >
              登录账号
            </button>
            <button
              type="button"
              className={`ui-segment-btn ${mode === 'register' ? 'ui-segment-btn-active' : ''}`}
              onClick={() => switchMode('register')}
            >
              注册新账号
            </button>
          </div>
          {onClose && (
            <button type="button" onClick={onClose} className="ui-icon-btn" aria-label="关闭">
              <CloseIcon className="h-5 w-5" />
            </button>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor={embedded ? 'account-username' : 'welcome-username'} className="ui-label">用户名</label>
          <input
            id={embedded ? 'account-username' : 'welcome-username'}
            type="text"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            placeholder="2-32 位字母、数字、下划线或中文"
            autoComplete="username"
            autoFocus
            className="ui-input"
          />
        </div>
        <div>
          <label htmlFor={embedded ? 'account-password' : 'welcome-password'} className="ui-label">密码</label>
          <input
            id={embedded ? 'account-password' : 'welcome-password'}
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder={mode === 'register' ? '至少 6 位' : '输入密码'}
            autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
            className="ui-input"
          />
        </div>

        {error && (
          <div className="rounded-xl border border-red-500/20 bg-red-500/10 px-3 py-2 text-xs leading-relaxed text-red-600 dark:text-red-400">
            {error}
          </div>
        )}

        <button type="submit" disabled={busy} className="ui-btn ui-btn-primary ui-btn-lg w-full">
          {busy ? '请稍候…' : mode === 'login' ? '登录' : '创建账号'}
        </button>
      </form>

      {!embedded && (
        <>
          <div className="my-5 flex items-center gap-3 text-[11px] text-[var(--text-secondary)]">
            <span className="h-px flex-1 bg-[var(--border)]" />
            <span>或者</span>
            <span className="h-px flex-1 bg-[var(--border)]" />
          </div>
          <button type="button" onClick={handleGuest} className="ui-btn ui-btn-secondary w-full">
            以游客身份继续
          </button>
          <p className="mt-3 text-center text-[11px] leading-relaxed text-[var(--text-secondary)]">
            游客数据只保存在本机；登录账号后可按账号独立保存，并在多设备之间同步。
          </p>
        </>
      )}

      {embedded && (
        <p className="mt-4 text-[11px] leading-relaxed text-[var(--text-secondary)]">
          {mode === 'register'
            ? '注册后会进入新账号的独立数据空间，可在「设置 → 云同步」导入 JSON 备份。'
            : '登录后会切换到该账号的独立数据空间，不会影响游客或其他账号的内容。'}
        </p>
      )}
    </div>
  );

  if (embedded) return form;

  return (
    <div className="relative min-h-screen overflow-hidden bg-[var(--background)] px-4 py-10 sm:px-6">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[420px]"
        style={{ background: 'radial-gradient(ellipse at top, color-mix(in srgb, var(--primary) 10%, transparent), transparent 65%)' }}
      />
      <div className="relative mx-auto flex min-h-[calc(100vh-5rem)] w-full max-w-5xl items-center">
        <div className="grid w-full items-center gap-10 lg:grid-cols-[1.05fr_1fr] lg:gap-16">
          <div className="animate-fade-up px-1 text-center lg:text-left">
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--card)] px-3 py-1 text-[10px] font-medium uppercase tracking-[0.32em] text-[var(--text-secondary)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--primary)]" />
              Reverie
            </div>
            <h1 className="mt-6 font-serif text-5xl font-medium tracking-[0.04em] text-[var(--text-primary)] sm:text-6xl">
              时光集
            </h1>
            <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-[var(--text-secondary)] lg:mx-0">
              把散落的图片与视频链接，收进一个安静、克制、好看的私人相册。相册、空间、时间线与云同步都在这里。
            </p>
            <div className="mt-8 grid grid-cols-3 gap-3 text-left">
              {[
                { title: '多账号隔离', desc: '每个账号独立数据' },
                { title: '多端云同步', desc: 'Neon 云端备份' },
                { title: '离线可用', desc: '本地优先存储' },
              ].map((item) => (
                <div key={item.title} className="rounded-2xl border border-[var(--border)] bg-[var(--card)] px-3 py-3">
                  <p className="text-xs font-semibold text-[var(--text-primary)]">{item.title}</p>
                  <p className="mt-1 text-[10px] leading-relaxed text-[var(--text-secondary)]">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="animate-fade-up" style={{ animationDelay: '80ms' }}>
            {form}
          </div>
        </div>
      </div>
    </div>
  );
};

export default WelcomeScreen;
