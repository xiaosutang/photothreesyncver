import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Album, ThemeMode, AlbumShape, Folder, UserProfile, LevelingData, AppBackupData, GridSize, Space, TrashEntry } from '../types';
import { InfoIcon } from './icons/InfoIcon';
import AboutModal from './modals/AboutModal';
import AppreciationOverlay from './AppreciationOverlay';
import { useLocalStorage } from './hooks/useLocalStorage';
import { useSessionStorage } from './hooks/useSessionStorage';
import { getTodayLocalKey } from './utils/date';
import {
    STORAGE_KEYS,
    applyBackupSnapshot,
    buildBackupSnapshot,
    parseBackupPayload,
    DEFAULT_INTRO_ENABLED,
    DEFAULT_INTRO_DURATION,
    INTRO_DURATION_MIN,
    INTRO_DURATION_MAX,
    DEFAULT_APPRECIATE_DURATION,
    APPRECIATE_DURATION_MIN,
    APPRECIATE_DURATION_MAX,
    DEFAULT_APPRECIATE_COUNT,
    APPRECIATE_COUNT_MIN,
    APPRECIATE_COUNT_MAX,
    DEFAULT_APPRECIATE_SHOW_TITLE,
} from './utils/backup';
import type { CloudSyncApi } from './hooks/useCloudSync';
import { getApiBase } from './utils/cloud';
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

const Toggle: React.FC<{ checked: boolean; onChange: () => void; ariaLabel: string }> = ({ checked, onChange, ariaLabel }) => (
    <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={ariaLabel}
        onClick={onChange}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-app-primary-50 ${
            checked ? 'bg-[var(--primary)]' : 'bg-[var(--border)]'
        }`}
    >
        <span
            className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
                checked ? 'translate-x-[22px]' : 'translate-x-0.5'
            }`}
        />
    </button>
);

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
    const [introEnabled, setIntroEnabled] = useLocalStorage<boolean>(STORAGE_KEYS.introEnabled, DEFAULT_INTRO_ENABLED);
    const [introDuration, setIntroDuration] = useLocalStorage<number>(STORAGE_KEYS.introDuration, DEFAULT_INTRO_DURATION);
    const [introDurationInput, setIntroDurationInput] = useState(String(introDuration));
    const [appreciateDuration, setAppreciateDuration] = useLocalStorage<number>(STORAGE_KEYS.appreciateDuration, DEFAULT_APPRECIATE_DURATION);
    const [appreciateDurationInput, setAppreciateDurationInput] = useState(appreciateDuration === 0 ? '' : String(appreciateDuration));
    const [appreciateCount, setAppreciateCount] = useLocalStorage<number>(STORAGE_KEYS.appreciateCount, DEFAULT_APPRECIATE_COUNT);
    const [appreciateCountInput, setAppreciateCountInput] = useState(String(appreciateCount));
    const [appreciateShowTitle, setAppreciateShowTitle] = useLocalStorage<boolean>(STORAGE_KEYS.appreciateShowTitle, DEFAULT_APPRECIATE_SHOW_TITLE);
    const [isAppreciating, setIsAppreciating] = useState(false);
    const closeAppreciation = useCallback(() => setIsAppreciating(false), []);

    const handleEnterAppreciation = () => {
        setIsAppreciating(true);
        const root = document.documentElement as HTMLElement & {
            webkitRequestFullscreen?: () => Promise<void> | void;
        };
        try {
            if (typeof root.requestFullscreen === 'function') {
                const result = root.requestFullscreen();
                if (result && typeof result.catch === 'function') void result.catch(() => {});
            } else if (typeof root.webkitRequestFullscreen === 'function') {
                const result = root.webkitRequestFullscreen();
                if (result && typeof (result as Promise<void>).catch === 'function') void (result as Promise<void>).catch(() => {});
            }
        } catch {
            // CSS fullscreen fallback when the browser blocks Fullscreen API.
        }
    };

    useEffect(() => {
        setIntroDurationInput(String(introDuration));
    }, [introDuration]);

    useEffect(() => {
        setAppreciateDurationInput(appreciateDuration === 0 ? '' : String(appreciateDuration));
    }, [appreciateDuration]);

    useEffect(() => {
        setAppreciateCountInput(String(appreciateCount));
    }, [appreciateCount]);

    const commitIntroDuration = (raw: string) => {
        const parsed = Number.parseInt(raw, 10);
        const next = Number.isFinite(parsed)
            ? Math.min(INTRO_DURATION_MAX, Math.max(INTRO_DURATION_MIN, parsed))
            : introDuration;
        setIntroDuration(next);
        setIntroDurationInput(String(next));
    };

    const commitAppreciateDuration = (raw: string) => {
        const parsed = Number.parseInt(raw, 10);
        if (!Number.isFinite(parsed)) {
            setAppreciateDurationInput(appreciateDuration === 0 ? '' : String(appreciateDuration));
            return;
        }
        const next = Math.min(APPRECIATE_DURATION_MAX, Math.max(APPRECIATE_DURATION_MIN, parsed));
        setAppreciateDuration(next);
        setAppreciateDurationInput(next === 0 ? '' : String(next));
    };

    const commitAppreciateCount = (raw: string) => {
        const parsed = Number.parseInt(raw, 10);
        const next = Number.isFinite(parsed)
            ? Math.min(APPRECIATE_COUNT_MAX, Math.max(APPRECIATE_COUNT_MIN, parsed))
            : appreciateCount;
        setAppreciateCount(next);
        setAppreciateCountInput(String(next));
    };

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

        if (proxy.startsWith('/')) {
            const base = getApiBase() || window.location.origin;
            return `${base}${proxy}?url=${encodeURIComponent(targetUrl)}`;
        }

        if (proxy.includes('?')) {
            return `${proxy}&url=${encodeURIComponent(targetUrl)}`;
        }
        return `${proxy}?url=${encodeURIComponent(targetUrl)}`;
    }, [webdavProxy]);

    const getWebDavHeaders = useCallback((isPut = false): HeadersInit => {
        const headers: Record<string, string> = {};
        if (webdavUser.trim() || webdavPassword.trim()) {
            try {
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
        if (fontUrlInput.trim()) {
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
        a.download = `reverie-full-backup-${getTodayLocalKey()}.json`;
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
            <div className="space-y-6">
                <section>
                    <h3 className="ui-section-title">外观与体验</h3>
                    <div className="ui-card divide-y divide-[var(--border)]">
                        <div className="flex items-center justify-between gap-4 px-4 py-3.5 sm:px-5">
                            <div className="min-w-0">
                                <p className="text-sm font-medium text-[var(--text-primary)]">深色模式</p>
                                <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">跟随当前主题切换中性深色表面</p>
                            </div>
                            <Toggle checked={theme === 'dark'} onChange={toggleTheme} ariaLabel="切换深色模式" />
                        </div>

                        <div className="flex items-center justify-between gap-4 px-4 py-3.5 sm:px-5">
                            <div className="min-w-0">
                                <p className="text-sm font-medium text-[var(--text-primary)]">豪华 UI 模式</p>
                                <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">为卡片和导航增加克制的毛玻璃层次</p>
                            </div>
                            <Toggle checked={isDeluxe} onChange={() => setIsDeluxe(!isDeluxe)} ariaLabel="切换豪华 UI 模式" />
                        </div>

                        <div className="px-4 py-3.5 sm:px-5">
                            <span className="ui-label">相册封面样式</span>
                            <div className="ui-segment">
                                <button
                                    type="button"
                                    onClick={() => setAlbumShape('standard')}
                                    className={`ui-segment-btn ${albumShape === 'standard' ? 'ui-segment-btn-active' : ''}`}
                                >
                                    默认（卡片）
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setAlbumShape('square')}
                                    className={`ui-segment-btn ${albumShape === 'square' ? 'ui-segment-btn-active' : ''}`}
                                >
                                    正方形（封面）
                                </button>
                            </div>
                        </div>

                        <div className="px-4 py-3.5 sm:px-5">
                            <label htmlFor="custom-font-url" className="ui-label">自定义字体 URL</label>
                            <div className="flex gap-2">
                                <input
                                    id="custom-font-url"
                                    type="text"
                                    value={fontUrlInput}
                                    onChange={(e) => setFontUrlInput(e.target.value)}
                                    placeholder="https://example.com/font.ttf"
                                    className="ui-input"
                                />
                                <button type="button" onClick={handleSaveFont} className="ui-btn ui-btn-secondary shrink-0">应用</button>
                            </div>
                        </div>
                    </div>
                </section>

                <section>
                    <h3 className="ui-section-title">开屏动画</h3>
                    <div className="ui-card divide-y divide-[var(--border)]">
                        <div className="flex items-center justify-between gap-4 px-4 py-3.5 sm:px-5">
                            <div className="min-w-0">
                                <p className="text-sm font-medium text-[var(--text-primary)]">启动炫酷动画</p>
                                <p className="mt-0.5 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                                    打开网页时全屏展示 6 行分层流动图片；未登录使用随机风景图，已登录且相册有内容时从相册随机取图。图片未加载完成或失败时显示闪烁星星。
                                </p>
                            </div>
                            <Toggle checked={introEnabled} onChange={() => setIntroEnabled(!introEnabled)} ariaLabel="切换启动炫酷动画" />
                        </div>
                        <div className="px-4 py-3.5 sm:px-5">
                            <div className="mb-2 flex items-center justify-between gap-3">
                                <span className="ui-label !mb-0">展示时长</span>
                                <span className="text-xs font-semibold text-[var(--text-primary)]">{introDuration} 秒</span>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                                {[5, 10, 15, 30, 60].map((seconds) => (
                                    <button
                                        key={seconds}
                                        type="button"
                                        onClick={() => setIntroDuration(seconds)}
                                        className={`rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
                                            introDuration === seconds
                                                ? 'border-transparent bg-[var(--text-primary)] text-[var(--background)]'
                                                : 'border-[var(--border)] bg-[var(--background-alt)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                                        }`}
                                    >
                                        {seconds} 秒
                                    </button>
                                ))}
                            </div>
                            <div className="mt-2.5 flex items-center gap-2">
                                <label htmlFor="intro-duration-custom" className="text-xs text-[var(--text-secondary)]">自定义</label>
                                <input
                                    id="intro-duration-custom"
                                    type="number"
                                    min={INTRO_DURATION_MIN}
                                    max={INTRO_DURATION_MAX}
                                    value={introDurationInput}
                                    onChange={(e) => setIntroDurationInput(e.target.value)}
                                    onBlur={() => commitIntroDuration(introDurationInput)}
                                    onKeyDown={(e) => { if (e.key === 'Enter') commitIntroDuration(introDurationInput); }}
                                    className="ui-input !w-24 !py-1.5 !text-xs"
                                />
                                <span className="text-xs text-[var(--text-secondary)]">秒（{INTRO_DURATION_MIN}–{INTRO_DURATION_MAX}）</span>
                            </div>
                            <p className="mt-2 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                                点击任意处或按 Esc 可提前跳过；系统开启“减少动画”时会自动跳过动画。
                            </p>
                        </div>
                    </div>
                </section>

                <section>
                    <h3 className="ui-section-title">沉浸欣赏</h3>
                    <div className="ui-card divide-y divide-[var(--border)]">
                        <div className="px-4 py-3.5 sm:px-5">
                            <div className="mb-2 flex items-center justify-between gap-3">
                                <span className="ui-label !mb-0">展示时长</span>
                                <span className="text-xs font-semibold text-[var(--text-primary)]">
                                    {appreciateDuration === 0 ? '不自动关闭' : `${appreciateDuration} 秒`}
                                </span>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                                {[10, 20, 30, 60, 120].map((seconds) => (
                                    <button
                                        key={seconds}
                                        type="button"
                                        onClick={() => setAppreciateDuration(seconds)}
                                        className={`rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
                                            appreciateDuration === seconds
                                                ? 'border-transparent bg-[var(--text-primary)] text-[var(--background)]'
                                                : 'border-[var(--border)] bg-[var(--background-alt)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                                        }`}
                                    >
                                        {seconds} 秒
                                    </button>
                                ))}
                                <button
                                    type="button"
                                    onClick={() => setAppreciateDuration(0)}
                                    className={`rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
                                        appreciateDuration === 0
                                            ? 'border-transparent bg-[var(--text-primary)] text-[var(--background)]'
                                            : 'border-[var(--border)] bg-[var(--background-alt)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                                    }`}
                                >
                                    不自动关闭
                                </button>
                            </div>
                            <div className="mt-2.5 flex items-center gap-2">
                                <label htmlFor="appreciate-duration-custom" className="text-xs text-[var(--text-secondary)]">自定义</label>
                                <input
                                    id="appreciate-duration-custom"
                                    type="number"
                                    min={APPRECIATE_DURATION_MIN}
                                    max={APPRECIATE_DURATION_MAX}
                                    value={appreciateDurationInput}
                                    onChange={(e) => setAppreciateDurationInput(e.target.value)}
                                    onBlur={() => commitAppreciateDuration(appreciateDurationInput)}
                                    onKeyDown={(e) => { if (e.key === 'Enter') commitAppreciateDuration(appreciateDurationInput); }}
                                    placeholder={appreciateDuration === 0 ? '不自动关闭' : ''}
                                    className="ui-input !w-24 !py-1.5 !text-xs"
                                />
                                <span className="text-xs text-[var(--text-secondary)]">秒（0–{APPRECIATE_DURATION_MAX}，0 表示不自动关闭）</span>
                            </div>
                            <p className="mt-2 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                                这些设置只用于应用内全屏欣赏，不影响启动开屏。
                            </p>
                        </div>
                        <div className="px-4 py-3.5 sm:px-5">
                            <div className="mb-2 flex items-center justify-between gap-3">
                                <span className="ui-label !mb-0">随机照片数量</span>
                                <span className="text-xs font-semibold text-[var(--text-primary)]">{appreciateCount} 张</span>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                                {[24, 48, 80, 120].map((count) => (
                                    <button
                                        key={count}
                                        type="button"
                                        onClick={() => setAppreciateCount(count)}
                                        className={`rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
                                            appreciateCount === count
                                                ? 'border-transparent bg-[var(--text-primary)] text-[var(--background)]'
                                                : 'border-[var(--border)] bg-[var(--background-alt)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                                        }`}
                                    >
                                        {count} 张
                                    </button>
                                ))}
                            </div>
                            <div className="mt-2.5 flex items-center gap-2">
                                <label htmlFor="appreciate-count-custom" className="text-xs text-[var(--text-secondary)]">自定义</label>
                                <input
                                    id="appreciate-count-custom"
                                    type="number"
                                    min={APPRECIATE_COUNT_MIN}
                                    max={APPRECIATE_COUNT_MAX}
                                    value={appreciateCountInput}
                                    onChange={(e) => setAppreciateCountInput(e.target.value)}
                                    onBlur={() => commitAppreciateCount(appreciateCountInput)}
                                    onKeyDown={(e) => { if (e.key === 'Enter') commitAppreciateCount(appreciateCountInput); }}
                                    className="ui-input !w-24 !py-1.5 !text-xs"
                                />
                                <span className="text-xs text-[var(--text-secondary)]">张（{APPRECIATE_COUNT_MIN}–{APPRECIATE_COUNT_MAX}）</span>
                            </div>
                            <p className="mt-2 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                                从当前账号全部相册图片中随机抽取不重复照片；不足时使用全部图片，没有图片时回退随机风景。
                            </p>
                        </div>
                        <div className="flex items-center justify-between gap-4 px-4 py-3.5 sm:px-5">
                            <div className="min-w-0">
                                <p className="text-sm font-medium text-[var(--text-primary)]">中间显示应用大字</p>
                                <p className="mt-0.5 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                                    关闭后隐藏中间的“时光集 / REVERIE”，只保留右上角退出按钮和底部进度条。
                                </p>
                            </div>
                            <Toggle checked={appreciateShowTitle} onChange={() => setAppreciateShowTitle(!appreciateShowTitle)} ariaLabel="切换欣赏模式应用大字" />
                        </div>
                        <div className="px-4 py-3.5 sm:px-5">
                            <button type="button" onClick={handleEnterAppreciation} className="ui-btn ui-btn-primary w-full">
                                进入全屏欣赏
                            </button>
                            <p className="mt-2 text-center text-[11px] text-[var(--text-secondary)]">
                                进入后点击画面可暂停/继续，Esc 或右上角按钮可退出。
                            </p>
                        </div>
                    </div>
                </section>

                <section>
                    <h3 className="ui-section-title">数据管理</h3>
                    <div className="ui-card space-y-3 p-4 sm:p-5">
                        <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--background-alt)] p-3">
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
                        <div className="grid grid-cols-2 gap-2.5">
                            <button type="button" onClick={handleExport} className="ui-btn ui-btn-primary w-full">
                                导出数据
                            </button>
                            <button type="button" onClick={() => fileInputRef.current?.click()} className="ui-btn ui-btn-secondary w-full">
                                导入数据
                            </button>
                        </div>
                        <input type="file" accept=".json" ref={fileInputRef} onChange={handleImport} className="hidden" />
                    </div>
                </section>

                <CloudSyncPanel cloud={cloud} />

                <section>
                    <h3 className="ui-section-title">WebDAV 云备份</h3>
                    <div className="ui-card space-y-4 p-4 sm:p-5">
                        <div>
                            <label htmlFor="webdav-url" className="ui-label">WebDAV 服务器地址</label>
                            <input
                                id="webdav-url"
                                type="text"
                                value={webdavUrl}
                                onChange={(e) => setWebdavUrl(e.target.value)}
                                placeholder="https://dav.jianguoyun.com/dav/"
                                className="ui-input"
                            />
                            <span className="mt-1 block text-[11px] text-[var(--text-secondary)]">例如坚果云: https://dav.jianguoyun.com/dav/ 或本地 WebDAV 服务。</span>
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div>
                                <label htmlFor="webdav-user" className="ui-label">用户名</label>
                                <input
                                    id="webdav-user"
                                    type="text"
                                    value={webdavUser}
                                    onChange={(e) => setWebdavUser(e.target.value)}
                                    placeholder="账号或邮箱"
                                    className="ui-input"
                                />
                            </div>
                            <div>
                                <label htmlFor="webdav-password" className="ui-label">密码 / 授权码</label>
                                <input
                                    id="webdav-password"
                                    type="password"
                                    value={webdavPassword}
                                    onChange={(e) => setWebdavPassword(e.target.value)}
                                    placeholder="密码或应用授权码"
                                    className="ui-input"
                                />
                                <span className="mt-1 block text-[11px] text-[var(--text-secondary)]">仅保存在当前会话，关闭浏览器后需重新输入。</span>
                            </div>
                        </div>

                        <div>
                            <label htmlFor="webdav-filename" className="ui-label">备份文件名</label>
                            <input
                                id="webdav-filename"
                                type="text"
                                value={webdavFilename}
                                onChange={(e) => setWebdavFilename(e.target.value)}
                                placeholder="gallery_backup.json"
                                className="ui-input"
                            />
                        </div>

                        <div>
                            <label htmlFor="webdav-proxy" className="ui-label">CORS 跨域代理</label>
                            <input
                                id="webdav-proxy"
                                type="text"
                                value={webdavProxy}
                                onChange={(e) => setWebdavProxy(e.target.value)}
                                placeholder="/api/proxy"
                                className="ui-input"
                            />
                            <span className="mt-1 block text-[11px] leading-relaxed text-[var(--text-secondary)]">
                                如果部署在 Vercel，使用默认的 <code>/api/proxy</code> 即可跨域连接。留空则代表不使用代理直接连。生产环境建议在服务端设置 <code>PROXY_ALLOWED_HOSTS</code> 限制可代理的域名。
                            </span>
                        </div>

                        <div className="space-y-2 pt-1">
                            <button
                                type="button"
                                onClick={handleWebDavTest}
                                disabled={isTesting || isSyncing}
                                className="ui-btn ui-btn-secondary w-full"
                            >
                                {isTesting ? '正在测试连接...' : '测试连接'}
                            </button>

                            <div className="grid grid-cols-2 gap-2.5">
                                <button
                                    type="button"
                                    onClick={handleWebDavBackup}
                                    disabled={isTesting || isSyncing}
                                    className="ui-btn ui-btn-primary w-full"
                                >
                                    {isSyncing ? '正在同步...' : '备份到云端'}
                                </button>
                                <button
                                    type="button"
                                    onClick={handleWebDavRestore}
                                    disabled={isTesting || isSyncing}
                                    className="ui-btn ui-btn-secondary w-full"
                                >
                                    {isSyncing ? '正在拉取...' : '从云端恢复'}
                                </button>
                            </div>
                        </div>
                    </div>
                </section>

                <section>
                    <h3 className="ui-section-title">信息与帮助</h3>
                    <div className="ui-card overflow-hidden">
                        <button type="button" onClick={() => setAboutOpen(true)} className="flex w-full items-center justify-between p-4 transition-colors hover:bg-[var(--background-alt)]">
                            <div className="flex items-center gap-3">
                                <InfoIcon className="h-5 w-5 text-[var(--primary)]" />
                                <span className="text-sm font-medium text-[var(--text-primary)]">更新日志与帮助</span>
                            </div>
                            <svg className="h-4 w-4 text-[var(--text-secondary)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                            </svg>
                        </button>
                    </div>
                </section>

                <section className="pt-4 text-center text-xs text-[var(--text-secondary)]">
                    <p className="font-medium text-[var(--text-primary)]">时光集 · Reverie</p>
                    <p className="mt-1">用心珍藏每一刻</p>
                </section>
            </div>
            <AboutModal isOpen={isAboutOpen} onClose={() => setAboutOpen(false)} />
            {isAppreciating && (
                <AppreciationOverlay
                    durationSeconds={appreciateDuration === 0 ? null : appreciateDuration}
                    photoCount={appreciateCount}
                    showTitle={appreciateShowTitle}
                    onClose={closeAppreciation}
                />
            )}
        </>
    );
};

export default Settings;
