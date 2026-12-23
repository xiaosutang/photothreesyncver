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
import MediaFilterPanel from './MediaFilterPanel';
import { albumMatchesMediaFilter, applyMediaFilters, MediaFilterState } from './utils/mediaFilter';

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
            className="relative group flex flex-col rounded-xl overflow-hidden bg-[var(--card)] border border-[var(--border)] shadow-md hover:shadow-xl transition-all duration-300 cursor-pointer transform hover:-translate-y-1"
        >
            <div className="h-32 sm:h-36 relative overflow-hidden bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                 {/* Folder Tab Effect */}
                 <div className="absolute top-2 left-2 px-2 py-1 bg-black/20 text-white text-xs rounded-md backdrop-blur-sm z-10 flex items-center">
                    <FolderIcon className="w-3 h-3 mr-1" />
                    文件夹
                 </div>

                {folder.coverUrl ? (
                    <img 
                        src={folder.coverUrl} 
                        alt={folder.name} 
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110 opacity-90 group-hover:opacity-100"
                        onError={(e) => { (e.target as HTMLImageElement).src = '/placeholder.svg'; }}
                    />
                ) : (
                     <div className="text-[var(--primary)] opacity-50">
                        <FolderIcon className="w-16 h-16" />
                    </div>
                )}
                 
                 <div className="absolute top-2 right-2 flex space-x-1 opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto transition-opacity">
                    <button 
                        onClick={(e) => { e.stopPropagation(); onEdit(); }}
                        className="p-1.5 bg-blue-500 text-white rounded-full hover:bg-blue-600 transition-colors"
                        title="编辑文件夹"
                    >
                        <EditIcon className="w-3.5 h-3.5" />
                    </button>
                    <button 
                        onClick={(e) => { e.stopPropagation(); onDelete(); }}
                        className="p-1.5 bg-red-500 text-white rounded-full hover:bg-red-600 transition-colors"
                        title="删除文件夹"
                    >
                        <DeleteIcon className="w-3.5 h-3.5" />
                    </button>
                 </div>
            </div>
            <div className="p-3 flex-1 flex flex-col justify-center relative">
                <h3 className="text-base font-bold truncate text-[var(--text-primary)]">{folder.name}</h3>
                <p className="text-xs text-[var(--text-secondary)] mt-1">{count} 个相册</p>
                 {folder.description && <p className="text-xs text-[var(--text-secondary)] mt-1 truncate opacity-70">{folder.description}</p>}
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
        }, 800); // 800ms long press
    };

    const handleTouchEnd = () => {
        if (timerRef.current) {
            clearTimeout(timerRef.current);
            timerRef.current = null;
        }
    };

    const interactionClass = isReordering 
            ? 'cursor-move ring-2 ring-[var(--primary)] ring-offset-2 dark:ring-offset-slate-900 animate-pulse-slow' 
            : 'cursor-pointer transform hover:-translate-y-1';

    const renderReorderControls = () => {
        if (!isReordering) return null;
        return (
            <div className="absolute inset-0 bg-black/40 flex items-center justify-center space-x-4 z-20 rounded-xl">
                {!isFirst && (
                    <button onClick={(e) => { e.stopPropagation(); onMoveLeft(); }} className="p-2 bg-white/20 hover:bg-white/40 rounded-full text-white backdrop-blur-sm">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                        </svg>
                    </button>
                )}
                {!isLast && (
                    <button onClick={(e) => { e.stopPropagation(); onMoveRight(); }} className="p-2 bg-white/20 hover:bg-white/40 rounded-full text-white backdrop-blur-sm">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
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
                className={`relative group aspect-square rounded-xl overflow-hidden shadow-lg ${interactionClass}`}
            >
                {isVideoCover ? (
                    <video
                        src={coverImage}
                        className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-110 bg-slate-200 dark:bg-slate-700"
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
                        className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-110 bg-slate-200 dark:bg-slate-700"
                        onError={(e) => { (e.target as HTMLImageElement).src = '/placeholder.svg'; }}
                    />
                )}
                {isVideoCover && <div className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-black/50 text-white text-[10px] font-semibold">VIDEO</div>}
                <div className="absolute inset-x-0 bottom-0 pt-10 pb-3 px-3 bg-gradient-to-t from-black/80 to-transparent flex flex-col justify-end">
                    <h3 className="font-bold text-white text-sm sm:text-base truncate drop-shadow-sm">{album.name}</h3>
                    <p className="text-xs text-slate-200 mt-0.5">{album.images.length} 张</p>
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
            className={`relative group flex flex-col rounded-xl overflow-hidden bg-[var(--card)] border border-[var(--border)] shadow-md hover:shadow-xl transition-all duration-300 ${interactionClass}`}
        >
            <div className="h-40 sm:h-48 relative overflow-hidden bg-slate-100 dark:bg-slate-800">
                {isVideoCover ? (
                    <video
                        src={coverImage}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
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
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                        onError={(e) => { (e.target as HTMLImageElement).src = '/placeholder.svg'; }}
                    />
                )}
                {isVideoCover && <div className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-black/50 text-white text-[10px] font-semibold z-10">VIDEO</div>}
                 {renderReorderControls()}
            </div>
            <div className="p-3 sm:p-4 flex-1 flex flex-col justify-center">
                <h3 className="text-base sm:text-lg font-bold truncate text-[var(--text-primary)]">{album.name}</h3>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">{album.images.length} 个媒体</p>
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

    // All images from all albums for the filter panel
    const allImages = useMemo(() => albums.flatMap(a => a.images), [albums]);

    // --- Data Filtering Logic ---
    const rootAlbums = useMemo(() => {
        if (!mediaFilter || !onMediaFilterChange) return albums;
        return albums.filter(album => albumMatchesMediaFilter(album, mediaFilter));
    }, [albums, mediaFilter, onMediaFilterChange]);
    
    // Folder Albums: Albums in the currently active folder
    const folderAlbums = useMemo(() => {
        const base = activeFolderId ? albums.filter(a => a.folderId === activeFolderId) : [];
        if (!mediaFilter || !onMediaFilterChange) return base;
        return base.filter(album => albumMatchesMediaFilter(album, mediaFilter));
    }, [albums, activeFolderId, mediaFilter, onMediaFilterChange]);

    // Active Folder Data
    const activeFolder = folders.find(f => f.id === activeFolderId);

    // --- Drag & Drop for Root Albums (Ordering) ---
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

        const fromIndex = albums.findIndex(album => album.id === sourceId);
        const toIndex = albums.findIndex(album => album.id === targetAlbumId);
        if (fromIndex < 0 || toIndex < 0) return;

        const newAlbums = [...albums];
        const [movedItem] = newAlbums.splice(fromIndex, 1);
        newAlbums.splice(toIndex, 0, movedItem);
        onReorderAlbums(newAlbums);
    };

    const moveItem = (albumId: string, direction: 'left' | 'right') => {
        const index = albums.findIndex(album => album.id === albumId);
        if (index < 0) return;
        const targetIndex = direction === 'left' ? index - 1 : index + 1;
        if (targetIndex >= 0 && targetIndex < albums.length) {
            const newAlbums = [...albums];
            [newAlbums[index], newAlbums[targetIndex]] = [newAlbums[targetIndex], newAlbums[index]];
            onReorderAlbums(newAlbums);
        }
    };
    
    // --- Render Logic ---

    const handleFolderClick = (folderId: string) => {
        setActiveFolderId(folderId);
    };

    const handleBackFromFolder = () => {
        setActiveFolderId(null);
    };

    const toggleFolderView = () => {
        setIsFolderView(!isFolderView);
        setActiveFolderId(null); // Reset deep nav
    };

    const confirmDeleteFolder = () => {
        if(deletingFolderId) {
            onDeleteFolder(deletingFolderId);
            setDeletingFolderId(null);
        }
    };

    const gridClass = 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5';

    const filterButton = mediaFilter && onMediaFilterChange ? (
        <button 
            onClick={() => setShowFilter(prev => !prev)} 
            className={`p-2 rounded-full hover:bg-[var(--background-alt)] ${showFilter ? 'text-[var(--primary)]' : 'text-[var(--text-secondary)] hover:text-[var(--primary)]'}`} 
            title="筛选"
        >
            <SearchIcon className="w-5 h-5" />
        </button>
    ) : null;

    const filterPanel = showFilter && mediaFilter && onMediaFilterChange ? (
        <div className="px-4 mb-2">
            <MediaFilterPanel images={allImages} value={mediaFilter} onChange={onMediaFilterChange} />
        </div>
    ) : null;

    // RENDER: Inside a specific folder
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
                            <button onClick={() => onAddAlbum(activeFolder.id)} className="p-2 rounded-full hover:bg-[var(--background-alt)] text-[var(--text-secondary)] hover:text-[var(--primary)]">
                                <PlusIcon className="w-6 h-6" />
                            </button>
                        </>
                    }
                />
                {filterPanel}
                 <div className="p-4">
                     <p className="text-[var(--text-secondary)] mb-6 px-1 text-sm">{activeFolder.description}</p>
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
                        <div className="text-center py-16 text-[var(--text-secondary)]">
                            <p>文件夹是空的。</p>
                            <p className="mt-2 text-sm">点击右上角 '+' 在此添加相册。</p>
                        </div>
                     )}
                 </div>
             </>
        );
    }

    // RENDER: Folder List View
    if (isFolderView) {
        return (
            <>
                <Header 
                    title="我的文件夹" 
                    showBackButton
                    onBack={toggleFolderView}
                    actions={
                        <button onClick={onAddFolder} className="p-2 rounded-full hover:bg-[var(--background-alt)] text-[var(--text-secondary)] hover:text-[var(--primary)]">
                            <PlusIcon className="w-6 h-6" />
                        </button>
                    }
                />
                <div className="p-4">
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
                        <div className="text-center py-16 text-[var(--text-secondary)]">
                            <p>还没有创建文件夹。</p>
                            <p className="mt-2 text-sm">点击右上角 '+' 创建分类文件夹。</p>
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

    // RENDER: Root View (Default)
    return (
        <>
            <Header 
                title={isReordering ? "调整顺序" : "我的相册"}
                actions={
                    isReordering ? (
                        <button onClick={() => setIsReordering(false)} className="px-3 py-1 bg-[var(--primary)] text-white text-sm rounded-full font-medium shadow-sm">
                            完成
                        </button>
                    ) : (
                        <>
                            <button onClick={toggleFolderView} className="p-2 rounded-full hover:bg-[var(--background-alt)] text-[var(--text-secondary)] hover:text-[var(--primary)]" title="文件夹">
                                <FolderIcon className="w-5 h-5" />
                            </button>
                             <button onClick={onSearch} className="p-2 rounded-full hover:bg-[var(--background-alt)] text-[var(--text-secondary)] hover:text-[var(--primary)]">
                                <SearchIcon className="w-5 h-5" />
                            </button>
                            {filterButton}
                            <button onClick={() => onAddAlbum()} className="p-2 rounded-full hover:bg-[var(--background-alt)] text-[var(--text-secondary)] hover:text-[var(--primary)]">
                                <PlusIcon className="w-6 h-6" />
                            </button>
                        </>
                    )
                }
            />
            {filterPanel}
            {isReordering && <div className="px-4 py-2 text-xs text-center text-[var(--text-secondary)] bg-[var(--background-alt)]">长按相册可拖拽(电脑) 或 使用箭头移动</div>}
            
            <div className="p-4">
                {rootAlbums.length > 0 ? (
                    <div className={`grid ${gridClass} gap-4`}>
                        {rootAlbums.map((album) => {
                            const fullIndex = albums.findIndex(item => item.id === album.id);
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
                                    isFirst={fullIndex <= 0}
                                    isLast={fullIndex === albums.length - 1}
                                    onLongPress={() => setIsReordering(true)}
                                    shape={albumShape}
                                />
                            );
                        })}
                    </div>
                ) : (
                    <div className="text-center py-16 text-[var(--text-secondary)]">
                        <p>这里空空如也。</p>
                        <p className="mt-2 text-sm">点击右上角 '+' 按钮创建第一个相册吧！</p>
                    </div>
                )}
            </div>
        </>
    );
};

export default AlbumList;