
import React, { useEffect, useRef, useState, useMemo } from 'react';
import { Album, AlbumShape, UserProfile, ThemeMode, LevelingData, Folder, GridSize, Space, TrashEntry } from '../types';
import Header from './Header';
import { themes } from './hooks/useTheme';
import { CameraIcon } from './icons/CameraIcon';
import { DeleteIcon } from './icons/DeleteIcon';
import { resolveMediaType } from './utils/media';
import Settings from './Settings';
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
        const startDate = firstImage ? new Date(firstImage.dateAdded).toLocaleDateString() : 'N/A';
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

    return (
        <>
            <Header title="我的" />
            <div className="p-4 space-y-6 pb-24">
                <div className="bg-[var(--card)] p-4 rounded-xl shadow-sm flex flex-col items-center text-center">
                    <div className="relative mb-4">
                         <img src={isEditing ? editData.avatarUrl : profile.avatarUrl} alt="Avatar" className="w-24 h-24 rounded-full object-cover border-4 border-[var(--background-alt)]" 
                         onError={(e) => {
                            const target = e.target as HTMLImageElement;
                            target.src = '/placeholder.svg';
                         }}
                        />
                        {isEditing && (
                            <button onClick={() => avatarInputRef.current?.click()} className="absolute inset-0 flex items-center justify-center bg-black/50 rounded-full text-white">
                                <CameraIcon className="w-8 h-8"/>
                            </button>
                        )}
                    </div>

                    {isEditing ? (
                        <>
                            <input type="file" accept="image/*" ref={avatarInputRef} onChange={handleAvatarChange} className="hidden" />
                            <input type="url" value={editData.avatarUrl} onChange={e => setEditData({...editData, avatarUrl: e.target.value})} placeholder="头像 URL" className="mb-2 w-full text-center bg-[var(--background-alt)] rounded-md p-1 border border-[var(--border)] text-sm"/>
                            <input type="text" value={editData.name} onChange={e => setEditData({...editData, name: e.target.value})} className="text-2xl font-bold mb-1 w-full text-center bg-[var(--background-alt)] rounded-md p-1 border border-[var(--border)]"/>
                            <textarea value={editData.signature} onChange={e => setEditData({...editData, signature: e.target.value})} className="text-[var(--text-secondary)] text-sm w-full text-center bg-[var(--background-alt)] rounded-md p-1 border border-[var(--border)]" rows={2}/>
                            <div className="flex space-x-2 mt-4">
                                <button onClick={handleSaveProfile} className="px-4 py-1 text-sm bg-[var(--primary)] text-white rounded-md">保存</button>
                                <button onClick={() => setIsEditing(false)} className="px-4 py-1 text-sm bg-[var(--background-alt)] rounded-md">取消</button>
                            </div>
                        </>
                    ) : (
                         <>
                            <h2 className="text-2xl font-bold">{profile.name} <span className="text-sm font-semibold text-[var(--primary)] align-middle">(Lv. {level})</span></h2>
                            <p className="text-[var(--text-secondary)] text-sm mt-1">{profile.signature}</p>
                            <button onClick={() => { setEditData(profile); setIsEditing(true); }} className="mt-4 px-4 py-1 text-sm bg-[var(--background-alt)] rounded-md">编辑资料</button>
                        </>
                    )}
                </div>

                <div className="grid grid-cols-5 gap-2 text-center">
                    <div className="bg-[var(--card)] p-2 rounded-xl shadow-sm">
                        <p className="text-xl font-bold text-[var(--primary)]">{stats.totalMedia}</p>
                        <p className="text-[10px] text-[var(--text-secondary)] mt-0.5">总图影</p>
                    </div>
                    <div className="bg-[var(--card)] p-2 rounded-xl shadow-sm">
                        <p className="text-xl font-bold text-[var(--primary)]">{stats.totalImages}</p>
                        <p className="text-[10px] text-[var(--text-secondary)] mt-0.5">总图片</p>
                    </div>
                    <div className="bg-[var(--card)] p-2 rounded-xl shadow-sm">
                        <p className="text-xl font-bold text-[var(--primary)]">{stats.totalVideos}</p>
                        <p className="text-[10px] text-[var(--text-secondary)] mt-0.5">总影片</p>
                    </div>
                    <div className="bg-[var(--card)] p-2 rounded-xl shadow-sm">
                        <p className="text-xl font-bold text-[var(--primary)]">{stats.totalAlbums}</p>
                        <p className="text-[10px] text-[var(--text-secondary)] mt-0.5">总相册</p>
                    </div>
                    <div className="bg-[var(--card)] p-2 rounded-xl shadow-sm">
                        <p className="text-sm font-bold text-[var(--primary)] leading-tight">{stats.startDate}</p>
                        <p className="text-[10px] text-[var(--text-secondary)] mt-0.5">使用日期</p>
                    </div>
                </div>

                <button
                    onClick={onOpenSpaces}
                    className="group relative w-full overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 text-left shadow-sm transition-transform duration-300 hover:-translate-y-0.5"
                >
                    <span className="absolute -right-10 -top-12 h-32 w-32 rounded-full bg-[#B86B4B]/10 blur-2xl" />
                    <div className="relative flex items-center justify-between gap-4">
                        <div className="min-w-0">
                            <p className="text-[10px] tracking-[0.34em] text-[var(--text-secondary)]">SPACES</p>
                            <h3 className="mt-1 font-serif text-2xl text-[var(--text-primary)]">空间</h3>
                            <p className="mt-1 text-xs text-[var(--text-secondary)]">
                                {spaces.length} 个主题空间 · 相册之外的另一个入口
                            </p>
                        </div>
                        <div className="flex shrink-0 -space-x-3">
                            {spacePreviewUrls.map((url, index) => (
                                <img
                                    key={`${url}-${index}`}
                                    src={url}
                                    alt=""
                                    loading="lazy"
                                    className="h-11 w-11 rounded-xl border-2 border-[var(--card)] object-cover shadow-sm"
                                    onError={(e) => { (e.target as HTMLImageElement).src = '/placeholder.svg'; }}
                                />
                            ))}
                            <span className="flex h-11 w-11 items-center justify-center rounded-xl border-2 border-[var(--card)] bg-[var(--background-alt)] text-xs font-semibold text-[var(--text-secondary)]">
                                +{spaces.length}
                            </span>
                        </div>
                    </div>
                    <span className="relative mt-3 inline-flex items-center text-xs font-medium text-[var(--primary)]">
                        进入空间 <span className="ml-1 transition-transform group-hover:translate-x-0.5">→</span>
                    </span>
                </button>

                <button
                    onClick={onOpenTrash}
                    className="group relative w-full overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 text-left shadow-sm transition-transform duration-300 hover:-translate-y-0.5"
                >
                    <span className="absolute -right-10 -top-12 h-32 w-32 rounded-full bg-red-500/10 blur-2xl" />
                    <div className="relative flex items-center justify-between gap-4">
                        <div className="min-w-0">
                            <p className="text-[10px] tracking-[0.34em] text-[var(--text-secondary)]">TRASH</p>
                            <h3 className="mt-1 font-serif text-2xl text-[var(--text-primary)]">回收站</h3>
                            <p className="mt-1 text-xs text-[var(--text-secondary)]">
                                {trashCount > 0 ? `${trashCount} 项等待清理 · 删除后保留 30 天` : '删除的相册和媒体会在这里保留 30 天'}
                            </p>
                        </div>
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--background-alt)] text-[var(--text-secondary)] transition-colors group-hover:text-red-500">
                            <DeleteIcon className="h-5 w-5" />
                        </span>
                    </div>
                    <span className="relative mt-3 inline-flex items-center text-xs font-medium text-[var(--primary)]">
                        进入回收站 <span className="ml-1 transition-transform group-hover:translate-x-0.5">→</span>
                    </span>
                </button>

                <div className="bg-[var(--card)] p-4 rounded-xl shadow-sm">
                    <h3 className="font-semibold mb-3">主题颜色</h3>
                    <div className="grid grid-cols-5 gap-3">
                        {themes.map(t => (
                            <button key={t.name} onClick={() => setTheme(t.name)} className={`w-full h-10 rounded-full border-2 ${theme === t.name ? 'border-[var(--primary)]' : 'border-transparent'}`} style={{background: `linear-gradient(45deg, ${t.dark['--primary']}, ${t.light['--primary']})`}}></button>
                        ))}
                    </div>
                </div>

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
