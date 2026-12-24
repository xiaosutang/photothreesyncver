import React from 'react';
import { toLocalDateKey } from './utils/date';
import { STORAGE_KEYS } from './utils/backup';

const SENSITIVE_RECOVERY_KEYS = new Set<string>([
    STORAGE_KEYS.auth,
    STORAGE_KEYS.accountSessions,
    STORAGE_KEYS.webdavPassword,
]);

const RECOVERY_KEYS = Array.from(new Set([
    ...Object.values(STORAGE_KEYS),
    'gallery-data',
    'gallery-folders',
    'gallery-spaces',
    'gallery-trash',
    'gallery-profile',
    'gallery-leveling',
    'theme',
])).filter((key) => !SENSITIVE_RECOVERY_KEYS.has(key));

interface ErrorBoundaryState {
    error: Error | null;
}

class ErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
    state: ErrorBoundaryState = { error: null };

    static getDerivedStateFromError(error: Error): ErrorBoundaryState {
        return { error };
    }

    componentDidCatch(error: Error, info: React.ErrorInfo) {
        console.error('App crashed:', error, info);
    }

    private handleExport = () => {
        const data: Record<string, unknown> = {};
        RECOVERY_KEYS.forEach((key) => {
            const raw = window.localStorage.getItem(key);
            if (raw === null) return;
            try {
                data[key] = JSON.parse(raw);
            } catch {
                data[key] = raw;
            }
        });

        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `reverie-recovery-${toLocalDateKey(new Date())}.json`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    private handleReload = () => {
        window.location.reload();
    };

    private handleReset = () => {
        const confirmed = window.confirm('这会删除本机上保存的相册、图片链接、资料和设置，且无法撤销。确定继续吗？');
        if (!confirmed) return;
        const secondConfirmed = window.confirm('请再次确认：删除后只能从你之前导出的备份恢复。');
        if (!secondConfirmed) return;
        const keysToRemove = new Set<string>(RECOVERY_KEYS);
        for (let index = 0; index < window.localStorage.length; index += 1) {
            const key = window.localStorage.key(index);
            if (key && key.startsWith('gallery-')) keysToRemove.add(key);
        }
        keysToRemove.add('theme');
        keysToRemove.forEach((key) => window.localStorage.removeItem(key));
        window.sessionStorage.removeItem(STORAGE_KEYS.webdavPassword);
        window.location.reload();
    };

    render() {
        if (!this.state.error) return this.props.children;

        return (
            <div style={{ minHeight: '100vh', padding: '24px', background: '#0b0c0f', color: '#f4f5f7', fontFamily: 'system-ui, sans-serif' }}>
                <div style={{ maxWidth: '640px', margin: '0 auto' }}>
                    <h1 style={{ fontSize: '20px', fontWeight: 600, marginBottom: '8px' }}>页面加载出错了</h1>
                    <p style={{ fontSize: '14px', color: '#9aa0aa', marginBottom: '16px' }}>
                        本地数据可能损坏或格式不兼容。建议先导出本地数据留底，再尝试重新加载。
                    </p>
                    <pre style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', background: '#16181d', padding: '12px', borderRadius: '12px', fontSize: '12px', color: '#fca5a5', border: '1px solid #24272f' }}>
                        {this.state.error.message}
                    </pre>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '16px' }}>
                        <button onClick={this.handleExport} style={{ padding: '8px 14px', borderRadius: '10px', border: 'none', background: '#f4f5f7', color: '#0b0c0f', cursor: 'pointer', fontWeight: 600 }}>
                            导出本地数据
                        </button>
                        <button onClick={this.handleReload} style={{ padding: '8px 14px', borderRadius: '10px', border: '1px solid #24272f', background: 'transparent', color: '#f4f5f7', cursor: 'pointer' }}>
                            重新加载
                        </button>
                        <button onClick={this.handleReset} style={{ padding: '8px 14px', borderRadius: '10px', border: 'none', background: '#dc2626', color: '#fff', cursor: 'pointer' }}>
                            清除本地数据
                        </button>
                    </div>
                </div>
            </div>
        );
    }
}

export default ErrorBoundary;
