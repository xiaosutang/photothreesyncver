import React, { useState, useRef, useMemo } from 'react';
import { Album, AlbumShape, Folder } from '../types';
import Header from './Header';
import { PlusIcon } from './icons/PlusIcon';
import { SearchIcon } from './icons/SearchIcon';
import { FolderIcon } from './icons/FolderIcon';
import ConfirmDeleteModal from './modals/ConfirmDeleteModal';
import { DeleteIcon } from './icons/DeleteIcon';
import { EditIcon } from './icons/EditIcon';
import EditFolderModal from './modals/EditFolderModal';
import { isVideoUrl } from './utils/media';
import { reorderAlbumByDrop } from './utils/albumOrder';
import { MoveIcon } from './icons/MoveIcon';
import MediaFilterPanel from './MediaFilterPanel';
import { albumMatchesMediaFilter, MediaFilterState } from './utils/mediaFilter';

interface AlbumListProps {
    albums: Album[];
    folders?: Folder[];
    onSelectAlbum: (albumId: string) => void;
    onAddAlbum: (folderId?: string) => void;
    onAddFolder: () => void;
    onUpdateFolder: (id: string, name: string, description: string, coverUrl: string) => void;
    onDeleteFolder: (folderId: string) => void;
    onReorderAlbums: (newAlbums: Album[]) => void;
    onSearch: () => void;
    albumShape?: AlbumShape;
    mediaFilter?: MediaFilterState;
    onMediaFilterChange?: (filter: MediaFilterState) => void;
}

const FolderCard: React.FC<{
    folder: Folder;
    count: number;
    onClick: () => void;
    onEdit: () => void;
    onDelete: () => void;
}> = ({ folder, count, onClick, onEdit, onDelete }) => {
    return (
        <div
            onClick={onClick}
            className="ui-card ui-card-interactive group relative flex cursor-pointer flex-col overflow-hidden"
        >
            <div className="relative flex h-32 items-center justify-center overflow-hidden bg-[var(--background-alt)] sm:h-36">
                <div className="absolute left-2.5 top-2.5 z-10 flex items-center gap-1 rounded-full bg-black/55 px-2 py-1 text-[10px] font-medium text-white backdrop-blur-sm">
                    <FolderIcon className="h-3 w-3" />
                    文件夹
                </div>

                {folder.coverUrl ? (
                    <img
                        src={folder.coverUrl}
                        alt={folder.name}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                        onError={(e) => { (e.target as HTMLImageElement).src = '/placeholder.svg'; }}
                    />
                ) : (
                    <div className="text-[var(--text-secondary)] opacity-50">
                        <FolderIcon className="h-14 w-14" />
                    </div>
                )}

                <div className="absolute right-2 top-2 flex gap-1 opacity-100 transition-opacity sm:pointer-events-none sm:opacity-0 sm:group-hover:pointer-events-auto sm:group-hover:opacity-100">
                    <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); onEdit(); }}
                        className="rounded-full bg-black/55 p-1.5 text-white backdrop-blur-sm transition-colors hover:bg-black/70"
                        title="编辑文件夹"
                    >
                        <EditIcon className="h-3.5 w-3.5" />
                    </button>
                    <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); onDelete(); }}
                        className="rounded-full bg-black/55 p-1.5 text-red-200 backdrop-blur-sm transition-colors hover:bg-black/70"
                        title="删除文件夹"
                    >
                        <DeleteIcon className="h-3.5 w-3.5" />
                    </button>
                </div>
            </div>
            <div className="flex flex-1 flex-col justify-center p-3.5">
                <h3 className="truncate text-[15px] font-semibold text-[var(--text-primary)]">{folder.name}</h3>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{count} 个相册</p>
                {folder.description && <p className="mt-1 truncate text-xs text-[var(--text-secondary)] opacity-75">{folder.description}</p>}
            </div>
        </div>
    );
};

const AlbumCard: React.FC<{
    album: Album;
    onClick: () => void;
    isReordering: boolean;
    onDragStart: (e: React.DragEvent) => void;
    onDragOver: (e: React.DragEvent) => void;
    onDrop: (e: React.DragEvent) => void;
    onMoveLeft: () => void;
    onMoveRight: () => void;
    isFirst: boolean;
    isLast: boolean;
    onLongPress: () => void;
    shape: AlbumShape;
}> = ({ album, onClick, isReordering, onDragStart, onDragOver, onDrop, onMoveLeft, onMoveRight, isFirst, isLast, onLongPress, shape }) => {
    const coverImage = album.coverUrl || album.images[0]?.url || '/placeholder.svg';
    const isVideoCover = isVideoUrl(coverImage);
    const timerRef = useRef<number | null>(null);

    const handleTouchStart = () => {
        timerRef.current = window.setTimeout(() => {
            onLongPress();
        }, 800);
    };

    const handleTouchEnd = () => {
        if (timerRef.current) {
            clearTimeout(timerRef.current);
            timerRef.current = null;
        }
    };

    const interactionClass = isReordering
        ? 'cursor-move ring-2 ring-[var(--primary)] ring-offset-2 ring-offset-[var(--background)] animate-pulse-slow'
        : 'cursor-pointer ui-card-interactive';

    const renderReorderControls = () => {
        if (!isReordering) return null;
        return (
            <div className="absolute inset-0 z-20 flex items-center justify-center gap-4 rounded-[inherit] bg-black/45">
                {!isFirst && (
                    <button type="button" onClick={(e) => { e.stopPropagation(); onMoveLeft(); }} className="rounded-full bg-white/20 p-2 text-white backdrop-blur-sm transition-colors hover:bg-white/35">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                        </svg>
                    </button>
                )}
                {!isLast && (
                    <button type="button" onClick={(e) => { e.stopPropagation(); onMoveRight(); }} className="rounded-full bg-white/20 p-2 text-white backdrop-blur-sm transition-colors hover:bg-white/35">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                        </svg>
                    </button>
                )}
            </div>
        );
    };

    if (shape === 'square') {
        return (
            <div
                onClick={isReordering ? undefined : onClick}
                draggable={isReordering}
                onDragStart={onDragStart}
                onDragOver={onDragOver}
                onDrop={onDrop}
                onTouchStart={!isReordering ? handleTouchStart : undefined}
                onTouchEnd={!isReordering ? handleTouchEnd : undefined}
                className={`ui-card relative aspect-square overflow-hidden ${interactionClass}`}
            >
                {isVideoCover ? (
                    <video
                        src={coverImage}
                        className="absolute inset-0 h-full w-full bg-[var(--background-alt)] object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                        muted
                        playsInline
                        preload="metadata"
                    />
                ) : (
                    <img
                        src={coverImage}
                        alt={album.name}
                        loading="lazy"
                        decoding="async"
                        className="absolute inset-0 h-full w-full bg-[var(--background-alt)] object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                        onError={(e) => { (e.target as HTMLImageElement).src = '/placeholder.svg'; }}
                    />
                )}
                {isVideoCover && <div className="absolute right-2 top-2 z-10 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-semibold text-white">VIDEO</div>}
                <div className="absolute inset-x-0 bottom-0 flex flex-col justify-end bg-gradient-to-t from-black/75 via-black/20 to-transparent px-3 pb-3 pt-10">
                    <h3 className="truncate text-sm font-semibold text-white drop-shadow-sm sm:text-[15px]">{album.name}</h3>
                    <p className="mt-0.5 text-[11px] text-white/75">{album.images.length} 张</p>
                </div>
                {renderReorderControls()}
            </div>
        );
    }

    return (
        <div
            onClick={isReordering ? undefined : onClick}
            draggable={isReordering}
            onDragStart={onDragStart}
            onDragOver={onDragOver}
            onDrop={onDrop}
            onTouchStart={!isReordering ? handleTouchStart : undefined}
            onTouchEnd={!isReordering ? handleTouchEnd : undefined}
            className={`ui-card group relative flex flex-col overflow-hidden ${interactionClass}`}
        >
            <div className="relative h-40 overflow-hidden bg-[var(--background-alt)] sm:h-48">
                {isVideoCover ? (
                    <video
                        src={coverImage}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                        muted
                        playsInline
                        preload="metadata"
                    />
                ) : (
                    <img
                        src={coverImage}
                        alt={album.name}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                        onError={(e) => { (e.target as HTMLImageElement).src = '/placeholder.svg'; }}
                    />
                )}
                {isVideoCover && <div className="absolute right-2.5 top-2.5 z-10 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-semibold text-white">VIDEO</div>}
                {renderReorderControls()}
            </div>
            <div className="flex flex-1 flex-col justify-center p-3.5 sm:p-4">
                <h3 className="truncate text-[15px] font-semibold text-[var(--text-primary)] sm:text-base">{album.name}</h3>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{album.images.length} 个媒体</p>
            </div>
        </div>
    );
};

const AlbumList: React.FC<AlbumListProps> = ({ albums, folders = [], onSelectAlbum, onAddAlbum, onAddFolder, onUpdateFolder, onDeleteFolder, onReorderAlbums, onSearch, albumShape = 'standard', mediaFilter, onMediaFilterChange }) => {
    const [isReordering, setIsReordering] = useState(false);
    const [isFolderView, setIsFolderView] = useState(false);
    const [activeFolderId, setActiveFolderId] = useState<string | null>(null);
    const [deletingFolderId, setDeletingFolderId] = useState<string | null>(null);
    const [editingFolder, setEditingFolder] = useState<Folder | null>(null);
    const [showFilter, setShowFilter] = useState(false);

    const draggedAlbumId = useRef<string | null>(null);

    const allImages = useMemo(() => albums.flatMap(a => a.images), [albums]);

    const rootAlbums = useMemo(() => {
        if (!mediaFilter || !onMediaFilterChange) return albums;
        return albums.filter(album => albumMatchesMediaFilter(album, mediaFilter));
    }, [albums, mediaFilter, onMediaFilterChange]);

    const folderAlbums = useMemo(() => {
        const base = activeFolderId ? albums.filter(a => a.folderId === activeFolderId) : [];
        if (!mediaFilter || !onMediaFilterChange) return base;
        return base.filter(album => albumMatchesMediaFilter(album, mediaFilter));
    }, [albums, activeFolderId, mediaFilter, onMediaFilterChange]);

    const activeFolder = folders.find(f => f.id === activeFolderId);

    const handleDragStart = (e: React.DragEvent, albumId: string) => {
        draggedAlbumId.current = albumId;
        e.dataTransfer.effectAllowed = 'move';
    };

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
    };

    const handleDrop = (e: React.DragEvent, targetAlbumId: string) => {
        e.preventDefault();
        const sourceId = draggedAlbumId.current;
        draggedAlbumId.current = null;
        if (!sourceId || sourceId === targetAlbumId) return;
        if (!rootAlbums.some(album => album.id === sourceId) || !rootAlbums.some(album => album.id === targetAlbumId)) return;

        const newAlbums = reorderAlbumByDrop(albums, sourceId, targetAlbumId);
        if (newAlbums !== albums) onReorderAlbums(newAlbums);
    };

    const moveItem = (albumId: string, direction: 'left' | 'right') => {
        const visibleIds = rootAlbums.map(album => album.id);
        const visibleIndex = visibleIds.indexOf(albumId);
        if (visibleIndex < 0) return;
        const targetVisibleIndex = direction === 'left' ? visibleIndex - 1 : visibleIndex + 1;
        if (targetVisibleIndex < 0 || targetVisibleIndex >= visibleIds.length) return;
        const targetAlbumId = visibleIds[targetVisibleIndex];

        const index = albums.findIndex(album => album.id === albumId);
        const targetIndex = albums.findIndex(album => album.id === targetAlbumId);
        if (index < 0 || targetIndex < 0) return;
        const newAlbums = [...albums];
        [newAlbums[index], newAlbums[targetIndex]] = [newAlbums[targetIndex], newAlbums[index]];
        onReorderAlbums(newAlbums);
    };

    const handleFolderClick = (folderId: string) => {
        setActiveFolderId(folderId);
    };

    const handleBackFromFolder = () => {
        setActiveFolderId(null);
    };

    const toggleFolderView = () => {
        setIsFolderView(!isFolderView);
        setActiveFolderId(null);
    };

    const confirmDeleteFolder = () => {
        if (deletingFolderId) {
            onDeleteFolder(deletingFolderId);
            setDeletingFolderId(null);
        }
    };

    const gridClass = 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5';
    const pageClass = 'mx-auto w-full max-w-[1280px] px-4 sm:px-6 lg:px-8';

    const filterButton = mediaFilter && onMediaFilterChange ? (
        <button
            type="button"
            onClick={() => setShowFilter(prev => !prev)}
            className={`ui-icon-btn ${showFilter ? 'ui-icon-btn-active' : ''}`}
            title="筛选"
            aria-label="筛选"
        >
            <SearchIcon className="h-5 w-5" />
        </button>
    ) : null;

    const filterPanel = showFilter && mediaFilter && onMediaFilterChange ? (
        <div className={`${pageClass} mb-3 mt-3`}>
            <MediaFilterPanel images={allImages} value={mediaFilter} onChange={onMediaFilterChange} />
        </div>
    ) : null;

    if (activeFolderId && activeFolder) {
        return (
            <>
                <Header
                    title={activeFolder.name}
                    showBackButton
                    onBack={handleBackFromFolder}
                    actions={
                        <>
                            {filterButton}
                            <button type="button" onClick={() => onAddAlbum(activeFolder.id)} className="ui-icon-btn" aria-label="新建相册">
                                <PlusIcon className="h-5 w-5" />
                            </button>
                        </>
                    }
                />
                {filterPanel}
                <div className={`${pageClass} pb-28 pt-4`}>
                    {activeFolder.description && (
                        <p className="mb-5 px-1 text-sm text-[var(--text-secondary)]">{activeFolder.description}</p>
                    )}
                    {folderAlbums.length > 0 ? (
                        <div className={`grid ${gridClass} gap-4`}>
                            {folderAlbums.map((album) => (
                                <AlbumCard
                                    key={album.id}
                                    album={album}
                                    onClick={() => onSelectAlbum(album.id)}
                                    isReordering={false}
                                    onDragStart={() => {}} onDragOver={() => {}} onDrop={() => {}} onMoveLeft={() => {}} onMoveRight={() => {}}
                                    isFirst={false} isLast={false} onLongPress={() => {}}
                                    shape={albumShape}
                                />
                            ))}
                        </div>
                    ) : (
                        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border)] px-6 py-16 text-center">
                            <p className="text-sm font-medium text-[var(--text-primary)]">文件夹是空的</p>
                            <p className="mt-1 text-xs text-[var(--text-secondary)]">点击右上角 + 在此添加相册。</p>
                        </div>
                    )}
                </div>
            </>
        );
    }

    if (isFolderView) {
        return (
            <>
                <Header
                    title="我的文件夹"
                    showBackButton
                    onBack={toggleFolderView}
                    actions={
                        <button type="button" onClick={onAddFolder} className="ui-icon-btn" aria-label="新建文件夹">
                            <PlusIcon className="h-5 w-5" />
                        </button>
                    }
                />
                <div className={`${pageClass} pb-28 pt-4`}>
                    {folders.length > 0 ? (
                        <div className={`grid ${gridClass} gap-4`}>
                            {folders.map(folder => {
                                const count = albums.filter(a => a.folderId === folder.id).length;
                                return (
                                    <FolderCard
                                        key={folder.id}
                                        folder={folder}
                                        count={count}
                                        onClick={() => handleFolderClick(folder.id)}
                                        onEdit={() => setEditingFolder(folder)}
                                        onDelete={() => setDeletingFolderId(folder.id)}
                                    />
                                );
                            })}
                        </div>
                    ) : (
                        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border)] px-6 py-16 text-center">
                            <p className="text-sm font-medium text-[var(--text-primary)]">还没有创建文件夹</p>
                            <p className="mt-1 text-xs text-[var(--text-secondary)]">点击右上角 + 创建分类文件夹。</p>
                        </div>
                    )}

                    <ConfirmDeleteModal
                        isOpen={!!deletingFolderId}
                        onClose={() => setDeletingFolderId(null)}
                        onConfirm={confirmDeleteFolder}
                        title="删除文件夹"
                        message="确定要删除这个文件夹吗？其中的相册将会被移动到根目录。"
                    />

                    {editingFolder && (
                        <EditFolderModal
                            isOpen={!!editingFolder}
                            onClose={() => setEditingFolder(null)}
                            onUpdate={onUpdateFolder}
                            folder={editingFolder}
                        />
                    )}
                </div>
            </>
        );
    }

    return (
        <>
            <Header
                title={isReordering ? '调整顺序' : '时光集'}
                actions={
                    isReordering ? (
                        <button type="button" onClick={() => setIsReordering(false)} className="ui-btn ui-btn-primary ui-btn-sm">
                            完成
                        </button>
                    ) : (
                        <>
                            <button type="button" onClick={() => setIsReordering(true)} className="ui-icon-btn" title="调整顺序" aria-label="调整顺序">
                                <MoveIcon className="h-5 w-5" />
                            </button>
                            <button type="button" onClick={toggleFolderView} className="ui-icon-btn" title="文件夹" aria-label="文件夹">
                                <FolderIcon className="h-5 w-5" />
                            </button>
                            <button type="button" onClick={onSearch} className="ui-icon-btn" title="搜索" aria-label="搜索">
                                <SearchIcon className="h-5 w-5" />
                            </button>
                            {filterButton}
                            <button type="button" onClick={() => onAddAlbum()} className="ui-icon-btn" title="新建相册" aria-label="新建相册">
                                <PlusIcon className="h-5 w-5" />
                            </button>
                        </>
                    )
                }
            />
            {filterPanel}
            {isReordering && (
                <div className={`${pageClass} mt-3`}>
                    <div className="rounded-xl bg-[var(--background-alt)] px-4 py-2 text-center text-xs text-[var(--text-secondary)]">
                        拖拽相册或使用箭头移动（电脑可随时点击排序按钮进入）
                    </div>
                </div>
            )}

            <div className={`${pageClass} pb-28 pt-4`}>
                <div className="mb-4 flex items-end justify-between gap-3 px-1">
                    <div>
                        <p className="text-[10px] font-semibold uppercase tracking-[0.32em] text-[var(--text-secondary)]">Library</p>
                        <p className="mt-1 text-xs text-[var(--text-secondary)]">{albums.length} 个相册 · {allImages.length} 个媒体</p>
                    </div>
                    <button type="button" onClick={() => onAddAlbum()} className="ui-btn ui-btn-secondary ui-btn-sm">
                        <PlusIcon className="h-3.5 w-3.5" />
                        新建相册
                    </button>
                </div>

                {rootAlbums.length > 0 ? (
                    <div className={`grid ${gridClass} gap-4`}>
                        {rootAlbums.map((album, visibleIndex) => {
                            return (
                                <AlbumCard
                                    key={album.id}
                                    album={album}
                                    onClick={() => onSelectAlbum(album.id)}
                                    isReordering={isReordering}
                                    onDragStart={(e) => handleDragStart(e, album.id)}
                                    onDragOver={handleDragOver}
                                    onDrop={(e) => handleDrop(e, album.id)}
                                    onMoveLeft={() => moveItem(album.id, 'left')}
                                    onMoveRight={() => moveItem(album.id, 'right')}
                                    isFirst={visibleIndex <= 0}
                                    isLast={visibleIndex === rootAlbums.length - 1}
                                    onLongPress={() => setIsReordering(true)}
                                    shape={albumShape}
                                />
                            );
                        })}
                    </div>
                ) : (
                    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border)] px-6 py-20 text-center">
                        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--background-alt)] text-[var(--text-secondary)]">
                            <PlusIcon className="h-5 w-5" />
                        </div>
                        <p className="mt-3 text-sm font-medium text-[var(--text-primary)]">这里空空如也</p>
                        <p className="mt-1 text-xs text-[var(--text-secondary)]">点击右上角 + 创建第一个相册，或通过底部 + 直接添加媒体。</p>
                        <button type="button" onClick={() => onAddAlbum()} className="ui-btn ui-btn-primary ui-btn-sm mt-4">
                            创建第一个相册
                        </button>
                    </div>
                )}
            </div>
        </>
    );
};

export default AlbumList;
