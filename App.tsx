
import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useLocalStorage } from './components/hooks/useLocalStorage';
import { Album, Image, Page, UserProfile, GridSize, Folder, LevelingData, XpHistoryEntry, Space, TrashEntry } from './types';
import BottomNav from './components/BottomNav';
import AlbumList from './components/AlbumList';
import AlbumDetail from './components/AlbumDetail';
import Profile from './components/Profile';
import TrashPage from './components/Trash';
import SpaceOverview from './components/SpaceOverview';
import SpaceDetail from './components/SpaceDetail';
import AddAlbumModal from './components/modals/AddAlbumModal';
import AddImageModal from './components/modals/AddImageModal';
import BatchImportModal from './components/modals/BatchImportModal';
import Timeline from './components/Timeline';
import Statistics from './components/Statistics';
import SearchModal from './components/modals/SearchModal';
import { useTheme } from './components/hooks/useTheme';
import ImageViewer from './components/modals/ImageViewer';
import AddFolderModal from './components/modals/AddFolderModal';
import SpaceModal from './components/modals/SpaceModal';
import ConfirmDeleteModal from './components/modals/ConfirmDeleteModal';
import { defaultMediaFilter, getSelectedTags, MediaFilterState } from './components/utils/mediaFilter';
import { getMediaTypeFromUrl, normalizeMediaItem, resolveMediaType } from './components/utils/media';
import { normalizeAlbums, normalizeFolders, normalizeLeveling, normalizeSpaces, normalizeTrash } from './components/utils/dataValidation';
import { DEFAULT_SPACES, mergeDefaultSpaces } from './components/utils/spaces';
import { createTrashId, purgeExpiredTrash } from './components/utils/trash';
import { getTodayLocalKey } from './components/utils/date';
import { STORAGE_KEYS } from './components/utils/backup';
import { useCloudSync } from './components/hooks/useCloudSync';
import SyncConflictModal from './components/modals/SyncConflictModal';

const DEFAULT_LEVELING: LevelingData = {
    totalXp: 0,
    checkInHistory: [],
    lastLoginDate: null,
    dailyXpGained: 0,
    xpHistory: [],
};

const App: React.FC = () => {
    const { themeName, setThemeName, mode, setMode, isDeluxe, setIsDeluxe, albumShape, setAlbumShape } = useTheme();
    const cloud = useCloudSync();
    const [albums, setAlbums] = useLocalStorage<Album[]>(STORAGE_KEYS.albums, []);
    const [folders, setFolders] = useLocalStorage<Folder[]>(STORAGE_KEYS.folders, []);
    const [spaces, setSpaces] = useLocalStorage<Space[]>(STORAGE_KEYS.spaces, DEFAULT_SPACES);
    const [spaceLayout, setSpaceLayout] = useLocalStorage<'float' | 'grid'>(STORAGE_KEYS.spaceLayout, 'float');
    const [profile, setProfile] = useLocalStorage<UserProfile>(STORAGE_KEYS.profile, {
        name: '游客',
        signature: '记录生活中的点点滴滴。',
        avatarUrl: '/placeholder.svg',
        id: `user-${Math.random().toString(36).substr(2, 9)}`,
    });
    const [customFont, setCustomFont] = useLocalStorage<string>(STORAGE_KEYS.font, '');
    const [gridSize, setGridSize] = useLocalStorage<GridSize>(STORAGE_KEYS.gridSize, 3); // Global default, might be deprecated
    const [levelingData, setLevelingData] = useLocalStorage<LevelingData>(STORAGE_KEYS.leveling, DEFAULT_LEVELING);
    const [trash, setTrash] = useLocalStorage<TrashEntry[]>(STORAGE_KEYS.trash, []);


    const [activePage, setActivePage] = useState<Page>(Page.ALBUMS);
    const [selectedAlbumId, setSelectedAlbumId] = useState<string | null>(null);
    const [selectedSpaceId, setSelectedSpaceId] = useState<string | null>(null);
    const [isSelectionMode, setIsSelectionMode] = useState(false);

    const [isAddAlbumModalOpen, setAddAlbumModalOpen] = useState(false);
    const [albumFolderForNew, setAlbumFolderForNew] = useState<string | undefined>(undefined);
    const [isAddFolderModalOpen, setAddFolderModalOpen] = useState(false);
    const [isAddImageModalOpen, setAddImageModalOpen] = useState(false);
    const [isBatchImportModalOpen, setBatchImportModalOpen] = useState(false);
    const [isSearchModalOpen, setSearchModalOpen] = useState(false);
    const [searchScopeAlbumId, setSearchScopeAlbumId] = useState<string | null>(null);
    const [albumIdForNewImage, setAlbumIdForNewImage] = useState<string | null>(null);
    const [lockAlbumForNewImage, setLockAlbumForNewImage] = useState(false);
    const [spaceIdsForNewImage, setSpaceIdsForNewImage] = useState<string[]>([]);
    const [isSpaceModalOpen, setSpaceModalOpen] = useState(false);
    const [editingSpace, setEditingSpace] = useState<Space | null>(null);
    const [deletingSpace, setDeletingSpace] = useState<Space | null>(null);
    const [globalMediaFilter, setGlobalMediaFilter] = useState<MediaFilterState>(defaultMediaFilter);

    // Toast state
    const [toastMessage, setToastMessage] = useState('');
    const [showToast, setShowToast] = useState(false);

    // Viewing image from search results
    const [searchedImage, setSearchedImage] = useState<Image | null>(null);
    const [searchedImages, setSearchedImages] = useState<Image[]>([]);
    
    useEffect(() => {
        setAlbums(prev => {
            const rawAlbums = prev as unknown;
            if (!Array.isArray(rawAlbums)) return prev;
            const normalized = normalizeAlbums(rawAlbums);
            const rawImageCount = rawAlbums.reduce((total, album) =>
                total + (album && typeof album === 'object' && Array.isArray((album as any).images) ? (album as any).images.length : 0), 0);
            const normalizedImageCount = normalized.reduce((total, album) => total + album.images.length, 0);
            if (normalized.length < rawAlbums.length || normalizedImageCount < rawImageCount) return prev;
            return JSON.stringify(normalized) === JSON.stringify(prev) ? prev : normalized;
        });
        setFolders(prev => {
            const rawFolders = prev as unknown;
            if (!Array.isArray(rawFolders)) return prev;
            const normalized = normalizeFolders(rawFolders);
            if (normalized.length < rawFolders.length) return prev;
            return JSON.stringify(normalized) === JSON.stringify(prev) ? prev : normalized;
        });
        setSpaces(prev => {
            const rawSpaces = prev as unknown;
            if (!Array.isArray(rawSpaces)) return DEFAULT_SPACES;
            const normalized = mergeDefaultSpaces(normalizeSpaces(rawSpaces));
            return JSON.stringify(normalized) === JSON.stringify(prev) ? prev : normalized;
        });
        setLevelingData(prev => {
            const normalized = normalizeLeveling(prev, DEFAULT_LEVELING);
            return JSON.stringify(normalized) === JSON.stringify(prev) ? prev : normalized;
        });
        setTrash(prev => {
            const raw = prev as unknown;
            if (!Array.isArray(raw)) return [];
            const normalized = normalizeTrash(raw);
            const purged = purgeExpiredTrash(normalized, Date.now()).trash;
            return JSON.stringify(purged) === JSON.stringify(prev) ? prev : purged;
        });
    }, []);

    useEffect(() => {
        const purge = () => {
            setTrash(prev => purgeExpiredTrash(Array.isArray(prev) ? prev : [], Date.now()).trash);
        };
        const timer = window.setInterval(purge, 6 * 60 * 60 * 1000);
        const handleVisibilityChange = () => {
            if (document.visibilityState === 'visible') purge();
        };
        document.addEventListener('visibilitychange', handleVisibilityChange);
        return () => {
            window.clearInterval(timer);
            document.removeEventListener('visibilitychange', handleVisibilityChange);
        };
    }, [setTrash]);

    // --- Leveling System Logic ---
    const getTodayString = () => getTodayLocalKey();

    const levelingRef = useRef(levelingData);

    useEffect(() => {
        levelingRef.current = levelingData;
    }, [levelingData]);

    const triggerToast = useCallback((msg: string) => {
        setToastMessage(msg);
        setShowToast(true);
    }, []);

    const addXp = useCallback((amount: number, reason: string) => {
        const today = getTodayString();
        const prev = levelingRef.current;

        // Specific check to prevent multiple daily check-ins
        if (reason === '每日签到' && (prev.checkInHistory || []).includes(today)) {
            triggerToast('今天已经签过到了哦');
            return;
        }

        if (reason === '每日登录' && prev.lastLoginDate === today) {
            return;
        }

        // Reset daily XP if it's a new day, otherwise use existing
        const dailyXpToday = prev.lastLoginDate === today ? prev.dailyXpGained : 0;

        if (dailyXpToday >= 50) {
            if (reason !== '每日登录') {
                triggerToast('今日经验已达上限！');
            }
            // Still update login date if it's a new day, and reset daily gain
            if (prev.lastLoginDate !== today) {
                const updated = { ...prev, lastLoginDate: today, dailyXpGained: 0 };
                levelingRef.current = updated;
                setLevelingData(updated);
            }
            return;
        }

        const xpToAdd = Math.min(amount, 50 - dailyXpToday);

        if (xpToAdd <= 0) {
            // Case where daily limit is met exactly now, but it's a new day
            if (prev.lastLoginDate !== today) {
                const updated = { ...prev, lastLoginDate: today, dailyXpGained: 0 };
                levelingRef.current = updated;
                setLevelingData(updated);
            }
            return;
        }

        triggerToast(`获得 ${xpToAdd} 点经验 (${reason})`);

        const newEntry: XpHistoryEntry = {
            timestamp: new Date().toISOString(),
            reason: reason,
            amount: xpToAdd,
        };

        const newCheckInHistory = reason === '每日签到' ? [...(prev.checkInHistory || []), today] : (prev.checkInHistory || []);

        const updated = {
            ...prev,
            totalXp: prev.totalXp + xpToAdd,
            checkInHistory: newCheckInHistory,
            lastLoginDate: today,
            dailyXpGained: dailyXpToday + xpToAdd,
            xpHistory: [newEntry, ...(prev.xpHistory || [])],
        };

        levelingRef.current = updated;
        setLevelingData(updated);
    }, [setLevelingData, triggerToast]);

    // Daily Login XP Bonus
    useEffect(() => {
        const today = getTodayString();
        if (levelingData.lastLoginDate !== today) {
            addXp(10, '每日登录');
        }
    }, []); // Runs once on app load


    // Apply custom font globally with high specificity
    useEffect(() => {
        const styleId = 'custom-font-style';
        let style = document.getElementById(styleId) as HTMLStyleElement;
        
        if (customFont) {
            if (!style) {
                style = document.createElement('style');
                style.id = styleId;
                document.head.appendChild(style);
            }
            style.innerHTML = `
                @font-face {
                    font-family: 'CustomFont';
                    src: url('${customFont}');
                    font-display: swap;
                }
                html, body, button, input, textarea, div, span, h1, h2, h3, h4, h5, h6, p, a {
                    font-family: 'CustomFont', ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif !important;
                }
            `;
        } else {
            if (style) {
                style.innerHTML = '';
            }
        }
    }, [customFont]);

    // Apply Deluxe CSS
    useEffect(() => {
        const styleId = 'deluxe-mode-style';
        let style = document.getElementById(styleId) as HTMLStyleElement;

        if (isDeluxe) {
            document.body.classList.add('deluxe-mode');
            if (!style) {
                style = document.createElement('style');
                style.id = styleId;
                document.head.appendChild(style);
            }
            // Deluxe Mode CSS Injection
            style.innerHTML = `
                @keyframes gradient-flow {
                    0% { background-position: 0% 50%; }
                    50% { background-position: 100% 50%; }
                    100% { background-position: 0% 50%; }
                }
                body {
                    background: linear-gradient(-45deg, var(--background), var(--background-alt), var(--primary), #60a5fa) !important;
                    background-size: 400% 400% !important;
                    animation: gradient-flow 15s ease infinite !important;
                    background-attachment: fixed !important;
                }
                
                /* Glassmorphism for Cards, Headers, Nav */
                .bg-\\[var\\(--card\\)\\], .bg-\\[var\\(--background\\)\\]\\/80, header, .fixed.bottom-0 > .absolute {
                    background-color: rgba(var(--card-rgb, 255, 255, 255), 0.65) !important;
                    backdrop-filter: blur(16px) !important;
                    -webkit-backdrop-filter: blur(16px) !important;
                    border: 1px solid rgba(255, 255, 255, 0.3) !important;
                    box-shadow: 0 4px 30px rgba(0, 0, 0, 0.1) !important;
                }
                
                /* Dark mode adjustments for glass */
                .dark .bg-\\[var\\(--card\\)\\], .dark .bg-\\[var\\(--background\\)\\]\\/80, .dark header, .dark .fixed.bottom-0 > .absolute {
                     background-color: rgba(30, 41, 59, 0.65) !important;
                     border: 1px solid rgba(255, 255, 255, 0.1) !important;
                }

                /* Buttons Glow */
                button.bg-\\[var\\(--primary\\)\\] {
                    box-shadow: 0 0 15px var(--primary);
                    transition: all 0.3s ease;
                }
                button.bg-\\[var\\(--primary\\)\\]:hover {
                    box-shadow: 0 0 25px var(--primary);
                    transform: translateY(-1px);
                }
            `;
        } else {
            document.body.classList.remove('deluxe-mode');
            if (style) {
                style.innerHTML = '';
            }
             document.body.style.background = '';
             document.body.style.backgroundSize = '';
             document.body.style.animation = '';
        }
    }, [isDeluxe]);

    // Toast timer
    useEffect(() => {
        if (showToast) {
            const timer = setTimeout(() => setShowToast(false), 3000);
            return () => clearTimeout(timer);
        }
    }, [showToast]);

    useEffect(() => {
        const handleStorageError = (event: Event) => {
            const detail = (event as CustomEvent<{ key?: string }>).detail;
            triggerToast(detail?.key
                ? `保存失败：本地存储空间不足或被禁用（${detail.key}）`
                : '保存失败：本地存储空间不足或被禁用');
        };
        window.addEventListener('gallery-storage-error', handleStorageError);
        return () => window.removeEventListener('gallery-storage-error', handleStorageError);
    }, [triggerToast]);

    useEffect(() => {
        if ('serviceWorker' in navigator) {
            window.addEventListener('load', () => {
                navigator.serviceWorker.register('/sw.js').then(registration => {
                    console.log('SW registered: ', registration);
                }).catch(registrationError => {
                    console.log('SW registration failed: ', registrationError);
                });
            });
        }
    }, []);

    const handleAddAlbum = (name: string, description: string, folderId?: string) => {
        const newAlbum: Album = {
            id: `album-${Date.now()}`,
            name,
            description,
            images: [],
            createdAt: new Date().toISOString(),
            folderId: folderId || undefined,
        };
        setAlbums(prev => [newAlbum, ...prev]);
        triggerToast('相册创建成功');
    };

    const handleAddFolder = (name: string, description: string, coverUrl: string) => {
        const newFolder: Folder = {
            id: `folder-${Date.now()}`,
            name,
            description,
            coverUrl: coverUrl || undefined,
            createdAt: new Date().toISOString(),
        };
        setFolders(prev => [newFolder, ...prev]);
        triggerToast('文件夹创建成功');
    };

    const handleUpdateFolder = (id: string, name: string, description: string, coverUrl: string) => {
        setFolders(prev => prev.map(f => f.id === id ? { ...f, name, description, coverUrl: coverUrl || undefined } : f));
        triggerToast('文件夹更新成功');
    };
    
    const handleUpdateAlbum = (id: string, name: string, description: string, coverUrl?: string, folderId?: string) => {
        setAlbums(prev => prev.map(album => album.id === id ? { ...album, name, description, coverUrl, folderId } : album));
    };

    const handleUpdateAlbumViewSettings = (albumId: string, settings: { mode?: 'grid' | 'timeline', gridSize?: GridSize }) => {
        setAlbums(prev => prev.map(album => {
            if (album.id === albumId) {
                const newSettings = {
                    mode: settings.mode || album.viewSettings?.mode || 'grid',
                    gridSize: settings.gridSize || album.viewSettings?.gridSize || 3
                };
                return { ...album, viewSettings: newSettings };
            }
            return album;
        }));
    };

    const handleDeleteAlbum = (id: string) => {
        const albumToDelete = albums.find(album => album.id === id);
        if (albumToDelete) {
            setTrash(prev => [{
                id: createTrashId(),
                type: 'album',
                deletedAt: new Date().toISOString(),
                album: albumToDelete,
            }, ...prev]);
        }
        setAlbums(prev => prev.filter(album => album.id !== id));
        if (selectedAlbumId === id) {
            setSelectedAlbumId(null);
            setActivePage(Page.ALBUMS);
        }
        triggerToast('相册已移入回收站，30 天内可恢复');
    };

    const handleDeleteFolder = (id: string) => {
        setFolders(prev => prev.filter(f => f.id !== id));
        // Also move albums out of this folder to root
        setAlbums(prev => prev.map(a => a.folderId === id ? { ...a, folderId: undefined } : a));
        triggerToast('文件夹已删除，相册已移至根目录');
    };

    const handleAddSpace = (name: string, description: string, coverUrl?: string, accent?: string) => {
        const newSpace: Space = {
            id: `space-${Date.now()}`,
            name,
            description,
            coverUrl: coverUrl || undefined,
            accent: accent || undefined,
            isSystem: false,
            createdAt: new Date().toISOString(),
        };
        setSpaces(prev => [...prev, newSpace]);
        triggerToast('空间创建成功');
    };

    const handleUpdateSpace = (id: string, name: string, description: string, coverUrl?: string, accent?: string) => {
        setSpaces(prev => prev.map(space => space.id === id
            ? { ...space, name, description, coverUrl: coverUrl || undefined, accent: accent || space.accent }
            : space));
        triggerToast('空间更新成功');
    };

    const handleDeleteSpace = (id: string) => {
        const target = spaces.find(space => space.id === id);
        if (!target) return;
        if (target.isSystem) {
            triggerToast('默认空间不能删除');
            return;
        }
        setSpaces(prev => prev.filter(space => space.id !== id));
        setAlbums(prev => prev.map(album => ({
            ...album,
            images: album.images.map(image => {
                if (!image.spaceIds?.includes(id)) return image;
                const nextSpaceIds = image.spaceIds.filter(spaceId => spaceId !== id);
                return { ...image, spaceIds: nextSpaceIds.length > 0 ? nextSpaceIds : undefined };
            }),
        })));
        setTrash(prev => prev.map(entry => {
            if (entry.type === 'image') {
                if (!entry.image.spaceIds?.includes(id)) return entry;
                const nextSpaceIds = entry.image.spaceIds.filter(spaceId => spaceId !== id);
                return {
                    ...entry,
                    image: { ...entry.image, spaceIds: nextSpaceIds.length > 0 ? nextSpaceIds : undefined },
                };
            }
            if (!entry.album.images.some(image => image.spaceIds?.includes(id))) return entry;
            return {
                ...entry,
                album: {
                    ...entry.album,
                    images: entry.album.images.map(image => {
                        if (!image.spaceIds?.includes(id)) return image;
                        const nextSpaceIds = image.spaceIds.filter(spaceId => spaceId !== id);
                        return { ...image, spaceIds: nextSpaceIds.length > 0 ? nextSpaceIds : undefined };
                    }),
                },
            };
        }));
        if (selectedSpaceId === id) setSelectedSpaceId(null);
        triggerToast(`空间 "${target.name}" 已删除`);
    };

    const openCreateSpaceModal = () => {
        setEditingSpace(null);
        setSpaceModalOpen(true);
    };

    const openEditSpaceModal = (space: Space) => {
        setEditingSpace(space);
        setSpaceModalOpen(true);
    };

    const handleSaveSpace = (name: string, description: string, coverUrl: string, accent: string) => {
        if (editingSpace) {
            handleUpdateSpace(editingSpace.id, name, description, coverUrl, accent);
        } else {
            handleAddSpace(name, description, coverUrl, accent);
        }
        setSpaceModalOpen(false);
        setEditingSpace(null);
    };

    const handleReorderAlbums = (newAlbums: Album[]) => {
        setAlbums(newAlbums);
    };
    
    const handleAddImage = (albumId: string, url: string, title: string, description: string, tags?: string[], spaceIds?: string[]) => {
        const newImage: Image = {
            id: `image-${Date.now()}`,
            url,
            title,
            description,
            dateAdded: new Date().toISOString(),
            mediaType: resolveMediaType({ url }),
            tags: tags || [],
            ...(spaceIds && spaceIds.length > 0 ? { spaceIds } : {}),
        };
        setAlbums(prev => prev.map(album => album.id === albumId ? { ...album, images: [newImage, ...album.images] } : album));
        triggerToast(newImage.mediaType === 'video' ? '视频添加成功' : '图片添加成功');
        addXp(2, '上传图片');
    };

    const handleBatchAddImages = (albumId: string, urls: string[], spaceIds?: string[]) => {
        const newImages: Image[] = urls.map((url, index) => {
            const fileName = url.substring(url.lastIndexOf('/') + 1).split('?')[0] || `Image ${index + 1}`;
            return {
                id: `image-${Date.now()}-${index}`,
                url,
                title: fileName,
                description: '',
                dateAdded: new Date().toISOString(),
                mediaType: resolveMediaType({ url }),
                ...(spaceIds && spaceIds.length > 0 ? { spaceIds } : {}),
            }
        });

        setAlbums(prev => prev.map(album => {
            if (album.id === albumId) {
                return { ...album, images: [...newImages, ...album.images] };
            }
            return album;
        }));
        triggerToast(`成功批量添加 ${urls.length} 个媒体文件`);
        addXp(urls.length * 2, '上传图片');
    };

    const handleUpdateImage = (albumId: string, imageId: string, title: string, description: string, url: string, tags?: string[], spaceIds?: string[]) => {
         setAlbums(prev => prev.map(album => {
            if (album.id === albumId) {
                return {
                    ...album,
                    images: album.images.map(img => img.id === imageId
                        ? {
                            ...img,
                            title,
                            description,
                            url,
                            mediaType: url.trim() === img.url ? resolveMediaType(img) : getMediaTypeFromUrl(url),
                            tags: tags || [],
                            spaceIds: spaceIds && spaceIds.length > 0 ? spaceIds : undefined,
                        }
                        : img),
                };
            }
            return album;
        }));
    };

    const handleDeleteTag = (tag: string) => {
        // 用当前 state 统计受影响图片数（在 updater 外执行，StrictMode 下安全）
        const affectedCount = albums.reduce((count, album) =>
            count + album.images.filter(img => img.tags && img.tags.includes(tag)).length, 0);

        // 从所有相册的所有图片中移除该标签（纯函数式更新，与现有 handler 写法一致）
        setAlbums(prev => prev.map(album => {
            const hasTag = album.images.some(img => img.tags && img.tags.includes(tag));
            if (!hasTag) return album;
            return {
                ...album,
                images: album.images.map(img =>
                    img.tags && img.tags.includes(tag)
                        ? { ...img, tags: img.tags.filter(t => t !== tag) }
                        : img
                ),
            };
        }));

        // 回收站里的快照也同步移除该标签，避免恢复后把已删除的标签带回来
        setTrash(prev => prev.map(entry => {
            if (entry.type === 'image') {
                if (!entry.image.tags?.includes(tag)) return entry;
                return {
                    ...entry,
                    image: { ...entry.image, tags: entry.image.tags.filter(item => item !== tag) },
                };
            }
            if (!entry.album.images.some(img => img.tags?.includes(tag))) return entry;
            return {
                ...entry,
                album: {
                    ...entry.album,
                    images: entry.album.images.map(img => (
                        img.tags?.includes(tag)
                            ? { ...img, tags: img.tags.filter(item => item !== tag) }
                            : img
                    )),
                },
            };
        }));

        // 若全局筛选恰好选中了被删除的标签，则一并清除，避免筛选指向已删除标签导致列表空白
        setGlobalMediaFilter(prev => ({
            ...prev,
            selectedTags: getSelectedTags(prev).filter(item => item.toLowerCase() !== tag.toLowerCase()),
            selectedTag: undefined,
        }));

        triggerToast(affectedCount > 0
            ? `标签 "${tag}" 已删除，并从 ${affectedCount} 张图片中移除`
            : `标签 "${tag}" 已删除`);
    };

    const handleRemoveImageFromSpace = (spaceId: string, albumId: string, imageId: string) => {
        setAlbums(prev => prev.map(album => {
            if (album.id !== albumId) return album;
            return {
                ...album,
                images: album.images.map(image => {
                    if (image.id !== imageId || !image.spaceIds?.includes(spaceId)) return image;
                    const nextSpaceIds = image.spaceIds.filter(id => id !== spaceId);
                    return { ...image, spaceIds: nextSpaceIds.length > 0 ? nextSpaceIds : undefined };
                }),
            };
        }));
        triggerToast('已从空间移除，原相册中的媒体仍然保留');
    };

    const handleBatchDeleteImages = (albumId: string, imageIds: string[]) => {
        const idsToDelete = new Set(imageIds);
        const album = albums.find(item => item.id === albumId);
        const imagesToDelete = album ? album.images.filter(img => idsToDelete.has(img.id)) : [];
        if (album && imagesToDelete.length > 0) {
            const deletedAt = new Date().toISOString();
            setTrash(prev => [
                ...imagesToDelete.map(image => ({
                    id: createTrashId(),
                    type: 'image' as const,
                    deletedAt,
                    albumId: album.id,
                    albumName: album.name,
                    image,
                })),
                ...prev,
            ]);
        }
        setAlbums(prev => prev.map(item => {
            if (item.id === albumId) {
                return { ...item, images: item.images.filter(img => !idsToDelete.has(img.id)) };
            }
            return item;
        }));
        triggerToast(`已删除 ${imageIds.length} 项，已移入回收站`);
    };

    const handleRestoreTrash = (trashId: string) => {
        const entry = trash.find(item => item.id === trashId);
        if (!entry) return;

        if (entry.type === 'album') {
            setAlbums(prev => {
                const existing = prev.find(album => album.id === entry.album.id);
                if (existing) {
                    const existingIds = new Set(existing.images.map(img => img.id));
                    const missingImages = entry.album.images.filter(img => !existingIds.has(img.id));
                    if (missingImages.length === 0) return prev;
                    return prev.map(album => album.id === existing.id
                        ? { ...album, images: [...missingImages, ...album.images] }
                        : album);
                }
                const restored = { ...entry.album };
                if (restored.folderId && !folders.some(folder => folder.id === restored.folderId)) {
                    restored.folderId = undefined;
                }
                return [restored, ...prev];
            });
            setTrash(prev => prev.filter(item => item.id !== trashId));
            triggerToast('相册已恢复');
            return;
        }

        const albumEntry = trash.find(item => item.type === 'album' && item.album.id === entry.albumId);
        if (albumEntry && albumEntry.type === 'album') {
            setAlbums(prev => {
                const existing = prev.find(album => album.id === albumEntry.album.id);
                if (existing) {
                    const existingIds = new Set(existing.images.map(img => img.id));
                    const additions = [entry.image, ...albumEntry.album.images]
                        .filter(img => {
                            if (existingIds.has(img.id)) return false;
                            existingIds.add(img.id);
                            return true;
                        });
                    if (additions.length === 0) return prev;
                    return prev.map(album => album.id === existing.id
                        ? { ...album, images: [...additions, ...album.images] }
                        : album);
                }
                const restored = {
                    ...albumEntry.album,
                    images: albumEntry.album.images.some(img => img.id === entry.image.id)
                        ? albumEntry.album.images
                        : [entry.image, ...albumEntry.album.images],
                };
                if (restored.folderId && !folders.some(folder => folder.id === restored.folderId)) {
                    restored.folderId = undefined;
                }
                return [restored, ...prev];
            });
            setTrash(prev => prev.filter(item => item.id !== trashId && item.id !== albumEntry.id));
            triggerToast('原相册和媒体已恢复');
            return;
        }

        setAlbums(prev => {
            const existing = prev.find(album => album.name === '未分类');
            if (existing) {
                return prev.map(album => album.id === existing.id
                    ? (album.images.some(img => img.id === entry.image.id)
                        ? album
                        : { ...album, images: [entry.image, ...album.images] })
                    : album);
            }
            return [{
                id: `album-${Date.now()}`,
                name: '未分类',
                description: '从回收站恢复的媒体',
                images: [entry.image],
                createdAt: new Date().toISOString(),
            }, ...prev];
        });
        setTrash(prev => prev.filter(item => item.id !== trashId));
        triggerToast('原相册已不存在，媒体已恢复到「未分类」');
    };

    const handlePermanentlyDeleteTrash = (trashId: string) => {
        setTrash(prev => prev.filter(item => item.id !== trashId));
        triggerToast('已永久删除');
    };

    const handleEmptyTrash = () => {
        setTrash([]);
        triggerToast('回收站已清空');
    };

    const handlePurgeExpiredTrash = () => {
        setTrash(prev => purgeExpiredTrash(Array.isArray(prev) ? prev : [], Date.now()).trash);
    };

    const handleMoveImages = (sourceAlbumId: string, targetAlbumId: string, imageIds: string[]) => {
        const idsToMove = new Set(imageIds);
        let imagesToMove: Image[] = [];

        // 1. Get images from source
        const sourceAlbum = albums.find(a => a.id === sourceAlbumId);
        if(sourceAlbum) {
            imagesToMove = sourceAlbum.images.filter(img => idsToMove.has(img.id));
        }

        if(imagesToMove.length === 0) return;

        // 2. Remove from source and add to target
        setAlbums(prev => prev.map(album => {
            if (album.id === sourceAlbumId) {
                return { ...album, images: album.images.filter(img => !idsToMove.has(img.id)) };
            }
            if (album.id === targetAlbumId) {
                return { ...album, images: [...imagesToMove, ...album.images] };
            }
            return album;
        }));
        triggerToast(`成功移动 ${imagesToMove.length} 张图片`);
    };
    
    const openAddAlbumModal = (folderId?: string) => {
        setAlbumFolderForNew(folderId);
        setAddAlbumModalOpen(true);
    };

    const openAddImageModal = (albumId: string | null, spaceIds: string[] = []) => {
        setAlbumIdForNewImage(albumId);
        setLockAlbumForNewImage(!!albumId);
        setSpaceIdsForNewImage(spaceIds);
        setAddImageModalOpen(true);
    };

    const openBatchImportModal = (albumId: string | null, spaceIds: string[] = []) => {
        setAlbumIdForNewImage(albumId);
        setLockAlbumForNewImage(!!albumId);
        setSpaceIdsForNewImage(spaceIds);
        setAddImageModalOpen(false);
        setBatchImportModalOpen(true);
    };

    const handleCreateDefaultAlbum = () => {
        const existing = albums.find(album => album.name === '未分类');
        if (existing) {
            setAlbumIdForNewImage(existing.id);
            return;
        }
        const newAlbum: Album = {
            id: `album-${Date.now()}`,
            name: '未分类',
            description: '添加媒体时自动创建的相册',
            images: [],
            createdAt: new Date().toISOString(),
        };
        setAlbums(prev => [newAlbum, ...prev]);
        setAlbumIdForNewImage(newAlbum.id);
        triggerToast('已创建「未分类」相册');
    };

    const openSpaces = () => {
        setSelectedSpaceId(null);
        setActivePage(Page.SPACES);
    };

    const openSpace = (spaceId: string) => {
        setSelectedSpaceId(spaceId);
        setActivePage(Page.SPACES);
    };

    const closeSpaces = () => {
        setSelectedSpaceId(null);
        setActivePage(Page.PROFILE);
    };

    const allImages = useMemo(() => {
        return albums.flatMap(album => album.images.map(normalizeMediaItem)).sort((a, b) => new Date(b.dateAdded).getTime() - new Date(a.dateAdded).getTime());
    }, [albums]);

    const handleSelectAlbum = (albumId: string) => {
        setSelectedAlbumId(albumId);
    };
    
    const handleSelectImageFromSearch = (image: Image, images: Image[]) => {
        setSearchedImage(image);
        setSearchedImages(images);
    }

    const handleBackToList = useCallback(() => {
        setSelectedAlbumId(null);
        setIsSelectionMode(false);
    }, []);
    
    const renderContent = () => {
        const selectedAlbum = albums.find(a => a.id === selectedAlbumId);
        if (selectedAlbum) {
            return <AlbumDetail 
                        album={selectedAlbum} 
                        onBack={handleBackToList} 
                        onAddImage={() => openAddImageModal(selectedAlbum.id)}
                        onUpdateImage={handleUpdateImage}
                        onUpdateAlbum={handleUpdateAlbum}
                        onUpdateAlbumViewSettings={handleUpdateAlbumViewSettings}
                        onDeleteAlbum={handleDeleteAlbum}
                        onBatchDeleteImages={handleBatchDeleteImages}
                        onMoveImages={handleMoveImages}
                        isSelectionMode={isSelectionMode}
                        setSelectionMode={setIsSelectionMode}
                        onSearch={() => {
                            setSearchScopeAlbumId(selectedAlbum.id);
                            setSearchModalOpen(true);
                        }}
                        allAlbums={albums}
                        folders={folders}
                        spaces={spaces}
                        onToast={triggerToast}
                    />;
        }

        const selectedSpace = spaces.find(space => space.id === selectedSpaceId);
        if (selectedSpace) {
            return <SpaceDetail
                        space={selectedSpace}
                        albums={albums}
                        spaces={spaces}
                        onBack={() => setSelectedSpaceId(null)}
                        onAddImage={() => openAddImageModal(null, [selectedSpace.id])}
                        onUpdateImage={handleUpdateImage}
                        onRemoveFromSpace={(albumId, imageId) => handleRemoveImageFromSpace(selectedSpace.id, albumId, imageId)}
                        onToast={triggerToast}
                    />;
        }

        switch (activePage) {
            case Page.ALBUMS:
                return <AlbumList 
                            albums={albums} 
                            folders={folders}
                            onSelectAlbum={handleSelectAlbum} 
                            onAddAlbum={openAddAlbumModal} 
                            onAddFolder={() => setAddFolderModalOpen(true)}
                            onUpdateFolder={handleUpdateFolder}
                            onDeleteFolder={handleDeleteFolder}
                            onReorderAlbums={handleReorderAlbums}
                            onSearch={() => {
                                setSearchScopeAlbumId(null);
                                setSearchModalOpen(true);
                            }}
                            albumShape={albumShape}
                            mediaFilter={globalMediaFilter}
                            onMediaFilterChange={setGlobalMediaFilter}
                        />;
            case Page.TIMELINE:
                return (
                    <Timeline
                        allImages={allImages}
                        albums={albums}
                        onToast={triggerToast}
                        mediaFilter={globalMediaFilter}
                        onMediaFilterChange={setGlobalMediaFilter}
                    />
                );
            case Page.STATISTICS:
                return <Statistics 
                            allImages={allImages} 
                            levelingData={levelingData}
                            onCheckIn={() => addXp(5, '每日签到')}
                        />;
            case Page.SPACES:
                return <SpaceOverview
                            spaces={spaces}
                            albums={albums}
                            layout={spaceLayout}
                            onLayoutChange={setSpaceLayout}
                            onBack={closeSpaces}
                            onSelectSpace={openSpace}
                            onAddSpace={openCreateSpaceModal}
                            onEditSpace={openEditSpaceModal}
                            onDeleteSpace={setDeletingSpace}
                        />;
            case Page.TRASH:
                return <TrashPage
                            trash={trash}
                            onBack={() => setActivePage(Page.PROFILE)}
                            onRestore={handleRestoreTrash}
                            onDeletePermanently={handlePermanentlyDeleteTrash}
                            onEmptyTrash={handleEmptyTrash}
                            onPurgeExpired={handlePurgeExpiredTrash}
                        />;
            case Page.PROFILE:
                return <Profile 
                            theme={themeName} 
                            setTheme={setThemeName} 
                            mode={mode} 
                            setMode={setMode} 
                            data={albums} 
                            setData={setAlbums} 
                            folders={folders}
                            setFolders={setFolders}
                            spaces={spaces}
                            setSpaces={setSpaces}
                            onOpenSpaces={openSpaces}
                            trash={trash}
                            setTrash={setTrash}
                            trashCount={trash.length}
                            onOpenTrash={() => setActivePage(Page.TRASH)}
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
                        />;
            default:
                return (
                    <AlbumList
                        albums={albums}
                        folders={folders}
                        onSelectAlbum={handleSelectAlbum}
                        onAddAlbum={openAddAlbumModal}
                        onAddFolder={() => setAddFolderModalOpen(true)}
                        onUpdateFolder={handleUpdateFolder}
                        onDeleteFolder={handleDeleteFolder}
                        onReorderAlbums={handleReorderAlbums}
                        onSearch={() => {
                            setSearchScopeAlbumId(null);
                            setSearchModalOpen(true);
                        }}
                        albumShape={albumShape}
                        mediaFilter={globalMediaFilter}
                        onMediaFilterChange={setGlobalMediaFilter}
                    />
                );
        }
    };
    
    const showNav = !selectedAlbumId && !selectedSpaceId && activePage !== Page.SPACES && activePage !== Page.TRASH && !isSelectionMode;

    const findAlbumName = (image: Image): string => {
        const album = albums.find(a => a.images.some(i => i.id === image.id));
        return album ? album.name : '未知相册';
    };

    return (
        <div className="flex flex-col h-screen font-sans">
            <main className="flex-1 overflow-y-auto pb-24">
                {renderContent()}
            </main>
            
            {showNav && <BottomNav 
                            activePage={activePage} 
                            setActivePage={setActivePage} 
                            onAddClick={() => openAddImageModal(null)} 
                        />}

            {/* Global Toast */}
            <div className={`fixed bottom-24 left-1/2 transform -translate-x-1/2 bg-black/80 text-white px-4 py-2 rounded-lg text-sm transition-opacity duration-300 pointer-events-none z-[200] ${showToast ? 'opacity-100' : 'opacity-0'}`}>
                {toastMessage}
            </div>

            <AddAlbumModal
                isOpen={isAddAlbumModalOpen}
                onClose={() => setAddAlbumModalOpen(false)}
                onAdd={handleAddAlbum}
                folders={folders}
                defaultFolderId={albumFolderForNew}
            />
            
            <AddFolderModal
                isOpen={isAddFolderModalOpen}
                onClose={() => setAddFolderModalOpen(false)}
                onAdd={handleAddFolder}
            />

            <AddImageModal
                isOpen={isAddImageModalOpen}
                onClose={() => setAddImageModalOpen(false)}
                onAdd={handleAddImage}
                albumId={albumIdForNewImage}
                lockAlbum={lockAlbumForNewImage}
                albums={albums}
                spaces={spaces}
                initialSpaceIds={spaceIdsForNewImage}
                onAlbumChange={setAlbumIdForNewImage}
                onCreateAlbum={handleCreateDefaultAlbum}
                onOpenBatchImport={openBatchImportModal}
                onDeleteTag={handleDeleteTag}
            />

            <BatchImportModal
                isOpen={isBatchImportModalOpen}
                onClose={() => setBatchImportModalOpen(false)}
                onBatchAdd={handleBatchAddImages}
                albums={albums}
                spaces={spaces}
                initialAlbumId={albumIdForNewImage}
                initialSpaceIds={spaceIdsForNewImage}
            />

            <SpaceModal
                isOpen={isSpaceModalOpen}
                onClose={() => {
                    setSpaceModalOpen(false);
                    setEditingSpace(null);
                }}
                onSave={handleSaveSpace}
                space={editingSpace}
            />

            <ConfirmDeleteModal
                isOpen={!!deletingSpace}
                onClose={() => setDeletingSpace(null)}
                onConfirm={() => {
                    if (deletingSpace) handleDeleteSpace(deletingSpace.id);
                    setDeletingSpace(null);
                }}
                title="删除空间"
                message={`您确定要删除空间 "${deletingSpace?.name || ''}" 吗？空间里的媒体不会被删除，只会从该空间移除。`}
            />

            <SyncConflictModal
                conflict={cloud.conflict}
                isSyncing={cloud.isSyncing}
                onUseCloud={() => { void cloud.resolveConflict('cloud'); }}
                onUseLocal={() => { void cloud.resolveConflict('local'); }}
                onClose={cloud.dismissConflict}
            />

            <SearchModal
                isOpen={isSearchModalOpen}
                onClose={() => {
                    setSearchModalOpen(false);
                    setSearchScopeAlbumId(null);
                }}
                albums={albums}
                scopeAlbumId={searchScopeAlbumId}
                onSelectAlbum={(id) => {
                    setActivePage(Page.ALBUMS);
                    setSelectedAlbumId(id);
                    setSearchScopeAlbumId(null);
                }}
                onSelectImage={handleSelectImageFromSearch}
            />
            
            {searchedImage && (() => {
                const searchedIndex = searchedImages.findIndex(img => img.id === searchedImage.id);
                return (
                    <ImageViewer
                        image={searchedImage}
                        albumName={findAlbumName(searchedImage)}
                        onClose={() => {
                            setSearchedImage(null);
                            setSearchedImages([]);
                        }}
                        hasNext={searchedIndex >= 0 && searchedIndex < searchedImages.length - 1}
                        hasPrev={searchedIndex > 0}
                        onNext={() => {
                            if (searchedIndex >= 0 && searchedIndex < searchedImages.length - 1) {
                                setSearchedImage(searchedImages[searchedIndex + 1]);
                            }
                        }}
                        onPrev={() => {
                            if (searchedIndex > 0) {
                                setSearchedImage(searchedImages[searchedIndex - 1]);
                            }
                        }}
                        onToast={triggerToast}
                    />
                );
            })()}
        </div>
    );
};

export default App;