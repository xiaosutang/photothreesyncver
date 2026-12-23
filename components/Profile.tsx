import React, { useEffect, useRef, useState, useMemo } from 'react';
import { Album, AlbumShape, UserProfile, ThemeMode, LevelingData, Folder, GridSize, Space, TrashEntry } from '../types';
import Header from './Header';
import { themes } from './hooks/useTheme';
import { CameraIcon } from './icons/CameraIcon';
import { DeleteIcon } from './icons/DeleteIcon';
import { resolveMediaType } from './utils/media';
import Settings from './Settings';
import AccountPanel from './AccountPanel';
import { calculateLevel } from './utils/leveling';
import type { CloudSyncApi } from './hooks/useCloudSync';

const AVATAR_COMPRESS_THRESHOLD = 300_000;
const AVATAR_MAX_SIZE = 512;

const readFileAsDataUrl = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
            if (typeof reader.result === 'string') resolve(reader.result);
            else reject(new Error('Invalid file'));
        };
        reader.onerror = () => reject(reader.error || new Error('Failed to read file'));
        reader.readAsDataURL(file);
    });

const loadImage = (src: string): Promise<HTMLImageElement> =>
    new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error('Failed to load image'));
        image.src = src;
    });

const compressImageDataUrl = async (dataUrl: string): Promise<string> => {
    const image = await loadImage(dataUrl);
    const width = image.naturalWidth || image.width;
    const height = image.naturalHeight || image.height;
    if (!width || !height) return dataUrl;

    const scale = Math.min(1, AVATAR_MAX_SIZE / Math.max(width, height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext('2d');
    if (!context) return dataUrl;
    context.drawImage(image, 0, 0, canvas.width, canvas.height);

    const webp = canvas.toDataURL('image/webp', 0.85);
    if (webp.startsWith('data:image/webp') && webp.length < dataUrl.length) return webp;

    const jpeg = canvas.toDataURL('image/jpeg', 0.85);
    return jpeg.length < dataUrl.length ? jpeg : dataUrl;
};

interface ProfileProps {
    theme: string;
    setTheme: (themeName: string) => void;
    mode: ThemeMode;
    setMode: React.Dispatch<React.SetStateAction<ThemeMode>>;
    data: Album[];
    setData: React.Dispatch<React.SetStateAction<Album[]>>;
    folders: Folder[];
    setFolders: React.Dispatch<React.SetStateAction<Folder[]>>;
    spaces: Space[];
    setSpaces: React.Dispatch<React.SetStateAction<Space[]>>;
    onOpenSpaces: () => void;
    trash: TrashEntry[];
    setTrash: React.Dispatch<React.SetStateAction<TrashEntry[]>>;
    trashCount: number;
    onOpenTrash: () => void;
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

const Profile: React.FC<ProfileProps> = ({ theme, setTheme, mode, setMode, data, setData, folders, setFolders, spaces, setSpaces, onOpenSpaces, trash, setTrash, trashCount, onOpenTrash, profile, setProfile, customFont, setCustomFont, gridSize, setGridSize, levelingData, setLevelingData, isDeluxe, setIsDeluxe, albumShape, setAlbumShape, spaceLayout, setSpaceLayout, cloud }) => {
    const avatarInputRef = useRef<HTMLInputElement>(null);
    const [isEditing, setIsEditing] = useState(false);
    const [editData, setEditData] = useState(profile);

    const stats = useMemo(() => {
        const allImages = data.flatMap(album => album.images);
        const totalImages = allImages.filter(img => resolveMediaType(img) === 'image').length;
        const totalVideos = allImages.filter(img => resolveMediaType(img) === 'video').length;
        const firstImage = [...allImages].sort((a, b) => new Date(a.dateAdded).getTime() - new Date(b.dateAdded).getTime())[0];
        const startDate = firstImage ? new Date(firstImage.dateAdded).toLocaleDateString() : '—';
        return {
            totalMedia: allImages.length,
            totalImages,
            totalVideos,
            totalAlbums: data.length,
            startDate,
        };
    }, [data]);

    useEffect(() => {
        if (!profile.avatarUrl.startsWith('data:image/') || profile.avatarUrl.length <= AVATAR_COMPRESS_THRESHOLD) return;
        let cancelled = false;
        compressImageDataUrl(profile.avatarUrl)
            .then((compressed) => {
                if (cancelled || compressed === profile.avatarUrl) return;
                setProfile(prev => prev.avatarUrl === profile.avatarUrl ? { ...prev, avatarUrl: compressed } : prev);
            })
            .catch((error) => console.error('Failed to compress avatar', error));
        return () => {
            cancelled = true;
        };
    }, [profile.avatarUrl, setProfile]);

    const handleSaveProfile = async () => {
        let nextProfile = editData;
        if (nextProfile.avatarUrl.startsWith('data:image/') && nextProfile.avatarUrl.length > AVATAR_COMPRESS_THRESHOLD) {
            try {
                nextProfile = { ...nextProfile, avatarUrl: await compressImageDataUrl(nextProfile.avatarUrl) };
            } catch (error) {
                console.error('Failed to compress avatar', error);
            }
        }
        setProfile(nextProfile);
        setEditData(nextProfile);
        setIsEditing(false);
    };

    const handleAvatarChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (!file) return;
        try {
            const dataUrl = await readFileAsDataUrl(file);
            const compressed = await compressImageDataUrl(dataUrl);
            setEditData(prev => ({ ...prev, avatarUrl: compressed }));
        } catch (error) {
            console.error('Failed to process avatar', error);
            alert('头像处理失败，请换一张图片试试。');
        }
    };

    const toggleMode = () => setMode(m => m === 'light' ? 'dark' : 'light');

    const { level } = calculateLevel(levelingData.totalXp);

    const spacePreviewUrls = useMemo(() => {
        const urls: string[] = [];
        for (const space of spaces) {
            for (const album of data) {
                for (const image of album.images) {
                    if (image.spaceIds?.includes(space.id) && resolveMediaType(image) === 'image') urls.push(image.url);
                    if (urls.length >= 3) return urls;
                }
            }
        }
        return urls;
    }, [spaces, data]);

    const displayAvatar = isEditing ? editData.avatarUrl : profile.avatarUrl;

    return (
        <>
            <Header title="我的" />
            <div className="mx-auto w-full max-w-[1280px] space-y-6 px-4 pb-28 pt-4 sm:px-6 lg:px-8">
                <section className="ui-card p-5 sm:p-6">
                    <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                        <div className="relative mx-auto shrink-0 sm:mx-0">
                            <img
                                src={displayAvatar}
                                alt="Avatar"
                                className="h-20 w-20 rounded-full object-cover ring-4 ring-[var(--background-alt)]"
                                onError={(e) => {
                                    const target = e.target as HTMLImageElement;
                                    target.src = '/placeholder.svg';
                                }}
                            />
                            {isEditing && (
                                <button
                                    type="button"
                                    onClick={() => avatarInputRef.current?.click()}
                                    className="absolute inset-0 flex items-center justify-center rounded-full bg-black/50 text-white transition-colors hover:bg-black/60"
                                >
                                    <CameraIcon className="h-6 w-6" />
                                </button>
                            )}
                            <input type="file" accept="image/*" ref={avatarInputRef} onChange={handleAvatarChange} className="hidden" />
                        </div>

                        <div className="min-w-0 flex-1 text-center sm:text-left">
                            {isEditing ? (
                                <div className="space-y-2.5">
                                    <input
                                        type="url"
                                        value={editData.avatarUrl}
                                        onChange={e => setEditData({ ...editData, avatarUrl: e.target.value })}
                                        placeholder="头像 URL"
                                        className="ui-input"
                                    />
                                    <input
                                        type="text"
                                        value={editData.name}
                                        onChange={e => setEditData({ ...editData, name: e.target.value })}
                                        className="ui-input text-base font-semibold"
                                        placeholder="昵称"
                                    />
                                    <textarea
                                        value={editData.signature}
                                        onChange={e => setEditData({ ...editData, signature: e.target.value })}
                                        className="ui-input resize-none"
                                        rows={2}
                                        placeholder="签名"
                                    />
                                    <div className="flex justify-center gap-2 sm:justify-start">
                                        <button type="button" onClick={handleSaveProfile} className="ui-btn ui-btn-primary ui-btn-sm">保存</button>
                                        <button type="button" onClick={() => setIsEditing(false)} className="ui-btn ui-btn-secondary ui-btn-sm">取消</button>
                                    </div>
                                </div>
                            ) : (
                                <>
                                    <div className="flex flex-col items-center gap-2 sm:flex-row sm:items-center">
                                        <h2 className="truncate text-2xl font-semibold tracking-tight text-[var(--text-primary)]">{profile.name}</h2>
                                        <span className="rounded-full bg-app-primary-10 px-2.5 py-0.5 text-[11px] font-semibold text-[var(--primary)]">Lv. {level}</span>
                                    </div>
                                    <p className="mt-1 text-sm text-[var(--text-secondary)]">{profile.signature || '还没有签名'}</p>
                                    <button
                                        type="button"
                                        onClick={() => { setEditData(profile); setIsEditing(true); }}
                                        className="ui-btn ui-btn-secondary ui-btn-sm mt-3"
                                    >
                                        编辑资料
                                    </button>
                                </>
                            )}
                        </div>
                    </div>
                </section>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                    {[
                        { label: '总图影', value: stats.totalMedia },
                        { label: '总图片', value: stats.totalImages },
                        { label: '总影片', value: stats.totalVideos },
                        { label: '总相册', value: stats.totalAlbums },
                        { label: '使用日期', value: stats.startDate, small: true },
                    ].map((item) => (
                        <div key={item.label} className="ui-card px-3 py-4 text-center">
                            <p className={`${item.small ? 'text-sm' : 'text-2xl'} font-semibold tracking-tight text-[var(--text-primary)]`}>{item.value}</p>
                            <p className="mt-1 text-[11px] text-[var(--text-secondary)]">{item.label}</p>
                        </div>
                    ))}
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                    <button type="button" onClick={onOpenSpaces} className="ui-card ui-card-interactive group p-5 text-left">
                        <div className="flex items-center justify-between gap-4">
                            <div className="min-w-0">
                                <p className="text-[10px] font-semibold uppercase tracking-[0.3em] text-[var(--text-secondary)]">Spaces</p>
                                <h3 className="mt-1 text-lg font-semibold text-[var(--text-primary)]">空间</h3>
                                <p className="mt-1 text-xs text-[var(--text-secondary)]">{spaces.length} 个主题空间 · 相册之外的另一个入口</p>
                            </div>
                            <div className="flex shrink-0 -space-x-2.5">
                                {spacePreviewUrls.map((url, index) => (
                                    <img
                                        key={`${url}-${index}`}
                                        src={url}
                                        alt=""
                                        loading="lazy"
                                        className="h-10 w-10 rounded-xl border-2 border-[var(--card)] object-cover"
                                        onError={(e) => { (e.target as HTMLImageElement).src = '/placeholder.svg'; }}
                                    />
                                ))}
                                <span className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[var(--card)] bg-[var(--background-alt)] text-[11px] font-semibold text-[var(--text-secondary)]">
                                    +{spaces.length}
                                </span>
                            </div>
                        </div>
                        <span className="mt-4 inline-flex items-center text-xs font-medium text-[var(--primary)]">
                            进入空间 <span className="ml-1 transition-transform group-hover:translate-x-0.5">→</span>
                        </span>
                    </button>

                    <button type="button" onClick={onOpenTrash} className="ui-card ui-card-interactive group p-5 text-left">
                        <div className="flex items-center justify-between gap-4">
                            <div className="min-w-0">
                                <p className="text-[10px] font-semibold uppercase tracking-[0.3em] text-[var(--text-secondary)]">Trash</p>
                                <h3 className="mt-1 text-lg font-semibold text-[var(--text-primary)]">回收站</h3>
                                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                                    {trashCount > 0 ? `${trashCount} 项等待清理 · 删除后保留 30 天` : '删除的相册和媒体会在这里保留 30 天'}
                                </p>
                            </div>
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--background-alt)] text-[var(--text-secondary)] transition-colors group-hover:text-red-500">
                                <DeleteIcon className="h-5 w-5" />
                            </span>
                        </div>
                        <span className="mt-4 inline-flex items-center text-xs font-medium text-[var(--primary)]">
                            进入回收站 <span className="ml-1 transition-transform group-hover:translate-x-0.5">→</span>
                        </span>
                    </button>
                </div>

                <AccountPanel cloud={cloud} />

                <section>
                    <h3 className="ui-section-title">主题颜色</h3>
                    <div className="ui-card p-4 sm:p-5">
                        <div className="grid grid-cols-5 gap-x-3 gap-y-4">
                            {themes.map(t => {
                                const active = theme === t.name;
                                return (
                                    <button
                                        key={t.name}
                                        type="button"
                                        onClick={() => setTheme(t.name)}
                                        className="group flex flex-col items-center gap-1.5"
                                    >
                                        <span
                                            className={`flex h-9 w-9 items-center justify-center rounded-full transition-transform group-hover:scale-105 ${active ? 'ring-2 ring-[var(--text-primary)] ring-offset-2 ring-offset-[var(--card)]' : ''}`}
                                            style={{ backgroundColor: t.light['--primary'] }}
                                        >
                                            {active && <span className="h-2 w-2 rounded-full bg-white" />}
                                        </span>
                                        <span className={`text-[10px] ${active ? 'font-semibold text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'}`}>{t.name}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </section>

                <Settings
                    theme={mode}
                    themeName={theme}
                    setThemeName={setTheme}
                    setMode={setMode}
                    toggleTheme={toggleMode}
                    data={data}
                    setData={setData}
                    folders={folders}
                    setFolders={setFolders}
                    spaces={spaces}
                    setSpaces={setSpaces}
                    trash={trash}
                    setTrash={setTrash}
                    profile={profile}
                    setProfile={setProfile}
                    customFont={customFont}
                    setCustomFont={setCustomFont}
                    gridSize={gridSize}
                    setGridSize={setGridSize}
                    levelingData={levelingData}
                    setLevelingData={setLevelingData}
                    isDeluxe={isDeluxe}
                    setIsDeluxe={setIsDeluxe}
                    albumShape={albumShape}
                    setAlbumShape={setAlbumShape}
                    spaceLayout={spaceLayout}
                    setSpaceLayout={setSpaceLayout}
                    cloud={cloud}
                />
            </div>
        </>
    );
};

export default Profile;
