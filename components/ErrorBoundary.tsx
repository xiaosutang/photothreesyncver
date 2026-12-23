import React from 'react';
import { toLocalDateKey } from './utils/date';

const STORAGE_KEYS = [
    'gallery-data',
    'gallery-folders',
    'gallery-spaces',
    'gallery-space-layout',
    'gallery-trash',
    'gallery-profile',
    'gallery-font',
    'gallery-grid-size',
    'gallery-leveling',
    'gallery-theme',
    'theme',
    'gallery-deluxe',
    'gallery-album-shape',
    'gallery-webdav-url',
    'gallery-webdav-user',
    'gallery-webdav-password',
    'gallery-webdav-filename',
    'gallery-webdav-proxy',
    'gallery-backup-include-webdav',
];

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
        STORAGE_KEYS.forEach((key) => {
            if (key === 'gallery-webdav-password') return;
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
        link.download = `huiyizhilang-recovery-${toLocalDateKey(new Date())}.json`;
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
        STORAGE_KEYS.forEach((key) => window.localStorage.removeItem(key));
        window.sessionStorage.removeItem('gallery-webdav-password');
        window.location.reload();
    };

    render() {
        if (!this.state.error) return this.props.children;

        return (
            <div style={{ minHeight: '100vh', padding: '24px', background: '#0f172a', color: '#f1f5f9', fontFamily: 'system-ui, sans-serif' }}>
                <div style={{ maxWidth: '640px', margin: '0 auto' }}>
                    <h1 style={{ fontSize: '20px', fontWeight: 700, marginBottom: '8px' }}>页面加载出错了</h1>
                    <p style={{ fontSize: '14px', color: '#94a3b8', marginBottom: '16px' }}>
                        本地数据可能损坏或格式不兼容。建议先导出本地数据留底，再尝试重新加载。
                    </p>
                    <pre style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', background: '#1e293b', padding: '12px', borderRadius: '8px', fontSize: '12px', color: '#fca5a5' }}>
                        {this.state.error.message}
                    </pre>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '16px' }}>
                        <button onClick={this.handleExport} style={{ padding: '8px 14px', borderRadius: '8px', border: 'none', background: '#3b82f6', color: '#fff', cursor: 'pointer' }}>
                            导出本地数据
                        </button>
                        <button onClick={this.handleReload} style={{ padding: '8px 14px', borderRadius: '8px', border: '1px solid #334155', background: 'transparent', color: '#f1f5f9', cursor: 'pointer' }}>
                            重新加载
                        </button>
                        <button onClick={this.handleReset} style={{ padding: '8px 14px', borderRadius: '8px', border: 'none', background: '#dc2626', color: '#fff', cursor: 'pointer' }}>
                            清除本地数据
                        </button>
                    </div>
                </div>
            </div>
        );
    }
}

export default ErrorBoundary;
