
import React, { useCallback, useRef, useState } from 'react';
import { Album, ThemeMode, AlbumShape, Folder, UserProfile, LevelingData, AppBackupData, GridSize, Space, TrashEntry } from '../types';
import { InfoIcon } from './icons/InfoIcon';
import AboutModal from './modals/AboutModal';
import { useLocalStorage } from './hooks/useLocalStorage';
import { useSessionStorage } from './hooks/useSessionStorage';
import { getTodayLocalKey } from './utils/date';
import {
    STORAGE_KEYS,
    applyBackupSnapshot,
    buildBackupSnapshot,
    parseBackupPayload,
} from './utils/backup';
import type { CloudSyncApi } from './hooks/useCloudSync';
import CloudSyncPanel from './CloudSyncPanel';

interface SettingsProps {
    theme: ThemeMode;
    themeName: string;
    setThemeName: (themeName: string) => void;
    setMode: React.Dispatch<React.SetStateAction<ThemeMode>>;
    toggleTheme: () => void;
    data: Album[];
    setData: React.Dispatch<React.SetStateAction<Album[]>>;
    folders: Folder[];
    setFolders: React.Dispatch<React.SetStateAction<Folder[]>>;
    spaces: Space[];
    setSpaces: React.Dispatch<React.SetStateAction<Space[]>>;
    trash: TrashEntry[];
    setTrash: React.Dispatch<React.SetStateAction<TrashEntry[]>>;
    profile: UserProfile;
    setProfile: React.Dispatch<React.SetStateAction<UserProfile>>;
    customFont: string;
    setCustomFont: (url: string) => void;
    gridSize: GridSize;
    setGridSize: React.Dispatch<React.SetStateAction<GridSize>>;
    levelingData: LevelingData;
    setLevelingData: React.Dispatch<React.SetStateAction<LevelingData>>;
    isDeluxe: boolean;
    setIsDeluxe: (val: boolean) => void;
    albumShape: AlbumShape;
    setAlbumShape: (shape: AlbumShape) => void;
    spaceLayout: 'float' | 'grid';
    setSpaceLayout: (layout: 'float' | 'grid') => void;
    cloud: CloudSyncApi;
}

const Settings: React.FC<SettingsProps> = ({
    theme,
    themeName,
    setThemeName,
    setMode,
    toggleTheme,
    data,
    setData,
    folders,
    setFolders,
    spaces,
    setSpaces,
    trash,
    setTrash,
    profile,
    setProfile,
    customFont,
    setCustomFont,
    gridSize,
    setGridSize,
    levelingData,
    setLevelingData,
    isDeluxe,
    setIsDeluxe,
    albumShape,
    setAlbumShape,
    spaceLayout,
    setSpaceLayout,
    cloud,
}) => {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [isAboutOpen, setAboutOpen] = useState(false);
    const [fontUrlInput, setFontUrlInput] = useState(customFont);

    // WebDAV states
    const [webdavUrl, setWebdavUrl] = useLocalStorage<string>(STORAGE_KEYS.webdavUrl, '');
    const [webdavUser, setWebdavUser] = useLocalStorage<string>(STORAGE_KEYS.webdavUser, '');
    const [webdavPassword, setWebdavPassword] = useSessionStorage<string>(STORAGE_KEYS.webdavPassword, '');
    const [webdavFilename, setWebdavFilename] = useLocalStorage<string>(STORAGE_KEYS.webdavFilename, 'gallery_backup.json');
    const [webdavProxy, setWebdavProxy] = useLocalStorage<string>(STORAGE_KEYS.webdavProxy, '/api/proxy');
    const [includeWebdavInBackup, setIncludeWebdavInBackup] = useLocalStorage<boolean>(STORAGE_KEYS.backupIncludeWebdav, true);

    const [isTesting, setIsTesting] = useState(false);
    const [isSyncing, setIsSyncing] = useState(false);

    const getFullWebDavUrl = useCallback((): string => {
        let baseUrl = webdavUrl.trim();
        if (!baseUrl) return '';
        if (!baseUrl.endsWith('/')) {
            baseUrl += '/';
        }
        return baseUrl + encodeURIComponent(webdavFilename.trim() || 'gallery_backup.json');
    }, [webdavUrl, webdavFilename]);

    const getFetchUrl = useCallback((targetUrl: string): string => {
        const proxy = webdavProxy.trim();
        if (!proxy) return targetUrl;
        
        // If the proxy is a relative path (like /api/proxy)
        if (proxy.startsWith('/')) {
            return `${window.location.origin}${proxy}?url=${encodeURIComponent(targetUrl)}`;
        }
        
        // If it's a full URL proxy (like https://proxy.com/api)
        if (proxy.includes('?')) {
            return `${proxy}&url=${encodeURIComponent(targetUrl)}`;
        }
        return `${proxy}?url=${encodeURIComponent(targetUrl)}`;
    }, [webdavProxy]);

    const getWebDavHeaders = useCallback((isPut = false): HeadersInit => {
        const headers: Record<string, string> = {};
        if (webdavUser.trim() || webdavPassword.trim()) {
            try {
                // Support Unicode characters in user/password
                const credentials = btoa(unescape(encodeURIComponent(`${webdavUser.trim()}:${webdavPassword.trim()}`)));
                headers['Authorization'] = `Basic ${credentials}`;
            } catch (e) {
                console.error('Failed to encode credentials', e);
            }
        }
        if (isPut) {
            headers['Content-Type'] = 'application/json; charset=utf-8';
        }
        return headers;
    }, [webdavUser, webdavPassword]);

    const handleWebDavTest = async () => {
        const url = getFullWebDavUrl();
        if (!url) {
            alert('请先填写 WebDAV 服务器地址。');
            return;
        }

        setIsTesting(true);
        try {
            // We can send a GET request to verify if the file exists and credentials are correct.
            const response = await fetch(getFetchUrl(url), {
                method: 'GET',
                headers: getWebDavHeaders(),
            });

            if (response.status === 200) {
                alert('连接成功！云端已存在备份文件。');
            } else if (response.status === 404) {
                alert('连接成功！但云端尚未创建备份文件（您现在可以点击“备份到云端”来创建）。');
            } else if (response.status === 401 || response.status === 403) {
                alert('连接失败：用户名或密码/授权码错误 (401/403)。');
            } else {
                alert(`连接返回异常状态码: ${response.status} ${response.statusText}`);
            }
        } catch (error) {
            console.error('WebDAV connection failed:', error);
            alert('连接失败。可能的原因：服务器地址不正确、网络不可达，或 WebDAV 服务器未允许跨域请求 (CORS)。');
        } finally {
            setIsTesting(false);
        }
    };

    const handleWebDavBackup = async () => {
        const url = getFullWebDavUrl();
        if (!url) {
            alert('请先填写 WebDAV 服务器地址。');
            return;
        }

        const backupData: AppBackupData = buildBackupSnapshot({
            includeWebdav: includeWebdavInBackup,
        });

        setIsSyncing(true);
        try {
            const response = await fetch(getFetchUrl(url), {
                method: 'PUT',
                headers: getWebDavHeaders(true),
                body: JSON.stringify(backupData, null, 2),
            });

            if (response.ok || response.status === 200 || response.status === 201 || response.status === 204) {
                alert('数据备份成功！已保存至 WebDAV 云端。');
            } else if (response.status === 401 || response.status === 403) {
                alert('备份失败：用户名或密码错误。');
            } else {
                alert(`备份失败：服务器返回 ${response.status} ${response.statusText}`);
            }
        } catch (error) {
            console.error('WebDAV upload failed:', error);
            alert('备份上传失败，请检查网络、服务器配置或跨域 CORS 设置。');
        } finally {
            setIsSyncing(false);
        }
    };

    const handleWebDavRestore = async () => {
        const url = getFullWebDavUrl();
        if (!url) {
            alert('请先填写 WebDAV 服务器地址。');
            return;
        }

        setIsSyncing(true);
        try {
            const response = await fetch(getFetchUrl(url), {
                method: 'GET',
                headers: getWebDavHeaders(),
            });

            if (response.status === 404) {
                alert('未在云端找到对应的备份文件，请确认文件名和路径是否正确。');
                return;
            } else if (response.status === 401 || response.status === 403) {
                alert('获取备份失败：用户名或密码错误。');
                return;
            } else if (!response.ok) {
                alert(`获取备份失败：服务器返回 ${response.status} ${response.statusText}`);
                return;
            }

            const importedData = await response.json();
            if (importedData && typeof importedData === 'object') {
                const info = Array.isArray(importedData) 
                    ? `包含相册: ${importedData.length} 个` 
                    : `备份时间: ${importedData.exportedAt ? new Date(importedData.exportedAt).toLocaleString() : '未知'}\n包含相册: ${importedData.albums?.length || 0} 个, 文件夹: ${importedData.folders?.length || 0} 个`;

                const confirmRestore = window.confirm(
                    `成功拉取到云端备份数据！\n\n${info}\n\n⚠️ 警告：恢复数据将覆盖您本地当前的全部数据和设置，此操作不可逆。确定要覆盖并同步吗？`
                );

                if (confirmRestore) {
                    const success = performImport(importedData);
                    if (success) {
                        alert('同步云端数据成功！页面已刷新。');
                    } else {
                        alert('数据解析失败，文件格式可能已损坏。');
                    }
                }
            } else {
                alert('拉取的数据格式不正确。');
            }
        } catch (error) {
            console.error('WebDAV restore failed:', error);
            alert('拉取备份失败，请确认备份文件是否存在，并检查网络或跨域 CORS 设置。');
        } finally {
            setIsSyncing(false);
        }
    };

    const handleSaveFont = () => {
        setCustomFont(fontUrlInput.trim());
        if(fontUrlInput.trim()){
            alert('字体设置已保存。');
        } else {
             alert('已重置为默认字体。');
        }
    };

    const handleExport = useCallback(() => {
        const backupData: AppBackupData = buildBackupSnapshot({
            includeWebdav: includeWebdavInBackup,
        });

        const jsonData = JSON.stringify(backupData, null, 2);
        const blob = new Blob([jsonData], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `gallery-full-backup-${getTodayLocalKey()}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }, [includeWebdavInBackup]);

    const performImport = useCallback((importedData: unknown): boolean => {
        const parsed = parseBackupPayload(importedData);
        if (!parsed.ok) {
            console.error('Failed to parse and apply import:', 'error' in parsed ? parsed.error : 'Invalid data format');
            return false;
        }
        try {
            applyBackupSnapshot(parsed.data);
        } catch (error) {
            console.error('Failed to apply import:', error);
            return false;
        }

        setTimeout(() => {
            window.location.reload();
        }, 100);

        return true;
    }, []);

    const handleImport = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                    const content = e.target?.result;
                    if (typeof content === 'string') {
                        const importedData = JSON.parse(content);
                        const success = performImport(importedData);
                        if (success) {
                            if (Array.isArray(importedData)) {
                                alert('旧版备份导入成功！已恢复相册数据，其它全局设置保持不变。');
                            } else {
                                alert('全局备份导入成功！已恢复相册、文件夹、资料、经验和外观设置。');
                            }
                        } else {
                            alert('导入失败，文件格式不正确。');
                        }
                    }
                } catch (error) {
                    console.error('Failed to import data:', error);
                    alert('导入失败，文件格式不正确。');
                }
            };
            reader.readAsText(file);
        }
        event.target.value = '';
    };

    return (
        <>
            <div className="p-4 space-y-6 pb-24">
                <section>
                    <h3 className="text-lg font-semibold mb-3 text-[var(--text-secondary)] px-1">外观 & 体验</h3>
                    <div className="bg-[var(--card)] p-4 rounded-xl shadow-sm space-y-5">
                         <div className="flex justify-between items-center pb-4 border-b border-[var(--border)]">
                            <span className="font-medium">✨ 豪华 UI 模式</span>
                            <button
                                onClick={() => setIsDeluxe(!isDeluxe)}
                                className={`relative inline-flex items-center h-6 rounded-full w-11 transition-all duration-300 focus:outline-none ${
                                    isDeluxe ? 'bg-gradient-to-r from-purple-500 to-pink-500 shadow-lg shadow-purple-500/30' : 'bg-slate-200 dark:bg-slate-600'
                                }`}
                            >
                                <span
                                    className={`${
                                        isDeluxe ? 'translate-x-6' : 'translate-x-1'
                                    } inline-block w-4 h-4 transform bg-white rounded-full transition-transform shadow-sm`}
                                />
                            </button>
                        </div>

                        <div className="flex justify-between items-center">
                            <span className="font-medium">深色模式</span>
                            <button
                                onClick={toggleTheme}
                                className="relative inline-flex items-center h-6 rounded-full w-11 transition-colors bg-slate-200 dark:bg-slate-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 dark:ring-offset-slate-800"
                            >
                                <span
                                    className={`${
                                        theme === 'dark' ? 'translate-x-6' : 'translate-x-1'
                                    } inline-block w-4 h-4 transform bg-white rounded-full transition-transform`}
                                />
                            </button>
                        </div>

                        <div>
                            <span className="block font-medium mb-2">相册封面样式</span>
                            <div className="flex space-x-2">
                                <button onClick={() => setAlbumShape('standard')} className={`flex-1 py-2 text-sm rounded-md border transition-all duration-200 ${albumShape === 'standard' ? 'bg-[var(--primary)] text-white border-transparent shadow-md' : 'bg-[var(--background-alt)] text-[var(--text-secondary)] border-[var(--border)]'}`}>默认 (卡片)</button>
                                <button onClick={() => setAlbumShape('square')} className={`flex-1 py-2 text-sm rounded-md border transition-all duration-200 ${albumShape === 'square' ? 'bg-[var(--primary)] text-white border-transparent shadow-md' : 'bg-[var(--background-alt)] text-[var(--text-secondary)] border-[var(--border)]'}`}>正方形 (封面)</button>
                            </div>
                        </div>

                         <div>
                            <label className="block text-sm font-medium mb-2">自定义字体 URL</label>
                            <div className="flex space-x-2">
                                <input 
                                    type="text" 
                                    value={fontUrlInput}
                                    onChange={(e) => setFontUrlInput(e.target.value)}
                                    placeholder="https://example.com/font.ttf"
                                    className="w-full px-3 py-1.5 border border-[var(--border)] rounded-md bg-[var(--background-alt)] text-[var(--text-primary)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                                />
                                <button onClick={handleSaveFont} className="px-3 py-1.5 bg-[var(--primary)] text-white text-sm rounded-md">应用</button>
                            </div>
                        </div>
                    </div>
                </section>

                <section>
                    <h3 className="text-lg font-semibold mb-3 text-[var(--text-secondary)] px-1">信息 & 帮助</h3>
                    <div className="bg-[var(--card)] rounded-xl shadow-sm divide-y divide-[var(--border)] overflow-hidden">
                        <button onClick={() => setAboutOpen(true)} className="w-full flex items-center justify-between p-4 hover:bg-[var(--background-alt)] transition-colors">
                            <div className="flex items-center space-x-3">
                                <InfoIcon className="w-6 h-6 text-[var(--primary)]" />
                                <span className="font-medium text-[var(--text-primary)]">更新日志与帮助</span>
                            </div>
                            <svg className="w-5 h-5 text-[var(--text-secondary)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                            </svg>
                        </button>
                    </div>
                </section>

                <section>
                    <h3 className="text-lg font-semibold mb-3 text-[var(--text-secondary)] px-1">数据管理</h3>
                    <div className="bg-[var(--card)] p-4 rounded-xl shadow-sm space-y-3">
                        <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-[var(--border)] bg-[var(--background-alt)] p-3">
                            <input
                                type="checkbox"
                                checked={includeWebdavInBackup}
                                onChange={(e) => setIncludeWebdavInBackup(e.target.checked)}
                                className="mt-0.5 h-4 w-4 accent-[var(--primary)]"
                            />
                            <span className="min-w-0">
                                <span className="block text-sm font-medium text-[var(--text-primary)]">备份包含 WebDAV 配置</span>
                                <span className="mt-0.5 block text-[11px] leading-relaxed text-[var(--text-secondary)]">
                                    勾选后导出和云备份包含服务器地址、用户名、文件名、代理；密码始终不会导出。取消勾选时只缺少这部分配置。
                                </span>
                            </span>
                        </label>
                         <button onClick={handleExport} className="w-full text-center px-4 py-2.5 bg-blue-600 text-white font-semibold rounded-lg shadow hover:bg-blue-700 transition-colors">
                            导出数据
                        </button>
                         <button onClick={() => fileInputRef.current?.click()} className="w-full text-center px-4 py-2.5 bg-slate-600 text-white font-semibold rounded-lg shadow hover:bg-slate-700 transition-colors">
                            导入数据
                        </button>
                        <input type="file" accept=".json" ref={fileInputRef} onChange={handleImport} className="hidden" />
                    </div>
                </section>

                <CloudSyncPanel cloud={cloud} />

                <section>
                    <h3 className="text-lg font-semibold mb-3 text-[var(--text-secondary)] px-1">📦 WebDAV 云备份</h3>
                    <div className="bg-[var(--card)] p-4 rounded-xl shadow-sm space-y-4">
                        <div>
                            <label className="block text-sm font-medium mb-1">WebDAV 服务器地址</label>
                            <input 
                                type="text" 
                                value={webdavUrl}
                                onChange={(e) => setWebdavUrl(e.target.value)}
                                placeholder="https://dav.jianguoyun.com/dav/"
                                className="w-full px-3 py-1.5 border border-[var(--border)] rounded-md bg-[var(--background-alt)] text-[var(--text-primary)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                            />
                            <span className="text-[10px] text-[var(--text-secondary)] mt-0.5 block">例如坚果云: https://dav.jianguoyun.com/dav/ 或本地 WebDAV 服务。</span>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-sm font-medium mb-1">用户名</label>
                                <input 
                                    type="text" 
                                    value={webdavUser}
                                    onChange={(e) => setWebdavUser(e.target.value)}
                                    placeholder="账号或邮箱"
                                    className="w-full px-3 py-1.5 border border-[var(--border)] rounded-md bg-[var(--background-alt)] text-[var(--text-primary)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium mb-1">密码 / 授权码</label>
                                <input 
                                    type="password" 
                                    value={webdavPassword}
                                    onChange={(e) => setWebdavPassword(e.target.value)}
                                    placeholder="密码或应用授权码"
                                    className="w-full px-3 py-1.5 border border-[var(--border)] rounded-md bg-[var(--background-alt)] text-[var(--text-primary)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                                />
                                <span className="text-[10px] text-[var(--text-secondary)] mt-0.5 block">仅保存在当前会话，关闭浏览器后需重新输入。</span>
                            </div>
                        </div>

                        <div>
                            <label className="block text-sm font-medium mb-1">备份文件名</label>
                            <input 
                                type="text" 
                                value={webdavFilename}
                                onChange={(e) => setWebdavFilename(e.target.value)}
                                placeholder="gallery_backup.json"
                                className="w-full px-3 py-1.5 border border-[var(--border)] rounded-md bg-[var(--background-alt)] text-[var(--text-primary)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium mb-1">CORS 跨域代理</label>
                            <input 
                                type="text" 
                                value={webdavProxy}
                                onChange={(e) => setWebdavProxy(e.target.value)}
                                placeholder="/api/proxy"
                                className="w-full px-3 py-1.5 border border-[var(--border)] rounded-md bg-[var(--background-alt)] text-[var(--text-primary)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                            />
                            <span className="text-[10px] text-[var(--text-secondary)] mt-0.5 block">如果您部署在 Cloudflare Pages 上，使用默认的 <code>/api/proxy</code> 即可无缝跨域连接。留空则代表不使用代理直接连。生产环境建议在服务端设置 <code>PROXY_ALLOWED_HOSTS</code> 限制可代理的域名。</span>
                        </div>

                        <div className="pt-2 space-y-2">
                            <button 
                                onClick={handleWebDavTest}
                                disabled={isTesting || isSyncing}
                                className="w-full text-center px-4 py-2 bg-slate-500 hover:bg-slate-600 disabled:bg-slate-300 text-white font-medium rounded-lg text-sm transition-colors"
                            >
                                {isTesting ? '正在测试连接...' : '测试连接'}
                            </button>
                            
                            <div className="grid grid-cols-2 gap-3">
                                <button 
                                    onClick={handleWebDavBackup}
                                    disabled={isTesting || isSyncing}
                                    className="w-full text-center px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 text-white font-medium rounded-lg text-sm transition-colors"
                                >
                                    {isSyncing ? '正在同步...' : '备份到云端'}
                                </button>
                                <button 
                                    onClick={handleWebDavRestore}
                                    disabled={isTesting || isSyncing}
                                    className="w-full text-center px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-300 text-white font-medium rounded-lg text-sm transition-colors"
                                >
                                    {isSyncing ? '正在拉取...' : '从云端恢复'}
                                </button>
                            </div>
                        </div>
                    </div>
                </section>

                <section className="text-center text-sm text-[var(--text-secondary)] pt-8">
                     <div className="flex items-center justify-center space-x-2">
                        <p className="font-semibold">回忆之廊 v3.0.0</p>
                     </div>
                    <p className="mt-1">用心珍藏每一刻</p>
                </section>
            </div>
            <AboutModal isOpen={isAboutOpen} onClose={() => setAboutOpen(false)} />
        </>
    );
};

export default Settings;