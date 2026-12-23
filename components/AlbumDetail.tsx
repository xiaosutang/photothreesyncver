import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Album, Folder, GridSize, Image, Space } from '../types';
import Header from './Header';
import ImageViewer from './modals/ImageViewer';
import EditAlbumModal from './modals/EditAlbumModal';
import ConfirmDeleteModal from './modals/ConfirmDeleteModal';
import { PlusIcon } from './icons/PlusIcon';
import { EditIcon } from './icons/EditIcon';
import { DeleteIcon } from './icons/DeleteIcon';
import EditImageModal from './modals/EditImageModal';
import { SelectIcon } from './icons/SelectIcon';
import { CheckCircleIcon } from './icons/CheckCircleIcon';
import { CloseIcon } from './icons/CloseIcon';
import { GridIcon } from './icons/GridIcon';
import { SearchIcon } from './icons/SearchIcon';
import { FilterIcon } from './icons/FilterIcon';
import { MoveIcon } from './icons/MoveIcon';
import { LinkIcon } from './icons/LinkIcon';
import { TimelineIcon } from './icons/TimelineIcon';
import MoveImageModal from './modals/MoveImageModal';
import { resolveMediaType } from './utils/media';
import MediaFilterPanel from './MediaFilterPanel';
import { applyMediaFilters, defaultMediaFilter, MediaFilterState } from './utils/mediaFilter';
import { preloadImageUrls } from './utils/imagePreload';

interface AlbumDetailProps {
    album: Album;
    onBack: () => void;
    onAddImage: () => void;
    onUpdateImage: (albumId: string, imageId: string, title: string, description: string, url: string, tags?: string[], spaceIds?: string[]) => void;
    onUpdateAlbum: (id: string, name: string, description: string, coverUrl?: string, folderId?: string) => void;
    onUpdateAlbumViewSettings: (albumId: string, settings: { mode?: 'grid' | 'timeline'; gridSize?: GridSize }) => void;
    onDeleteAlbum: (id: string) => void;
    onBatchDeleteImages: (albumId: string, imageIds: string[]) => void;
    onMoveImages: (sourceAlbumId: string, targetAlbumId: string, imageIds: string[]) => void;
    isSelectionMode: boolean;
    setSelectionMode: (isSelection: boolean) => void;
    onSearch: () => void;
    allAlbums: Album[];
    folders?: Folder[];
    spaces: Space[];
    onToast: (msg: string) => void;
}

const PAGE_SIZE = 15;

interface MediaThumbProps {
    image: Image;
    isSelected: boolean;
    isSelectionMode: boolean;
    onOpen: (image: Image) => void;
}

const MediaThumb: React.FC<MediaThumbProps> = React.memo(({ image, isSelected, isSelectionMode, onOpen }) => {
    const isVideo = resolveMediaType(image) === 'video';
    const mediaClass = `w-full h-full object-cover rounded-md transition-transform duration-200 ${
        isSelectionMode
            ? (isSelected ? 'scale-90 opacity-70' : 'group-hover:scale-95')
            : 'group-hover:scale-105'
    } ${isVideo ? 'bg-black' : 'bg-gray-200 dark:bg-gray-700'}`;

    return (
        <div className="media-cell relative group aspect-square cursor-pointer" onClick={() => onOpen(image)}>
            {isVideo ? (
                <video src={image.url} className={mediaClass} muted playsInline preload="metadata" />
            ) : (
                <img src={image.url} alt={image.title} loading="eager" decoding="async" className={mediaClass} />
            )}
            {isVideo && <div className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-full bg-black/50 text-white text-[10px] font-semibold z-10">VIDEO</div>}
            {isSelectionMode && (
                <div className={`absolute inset-0 rounded-md transition-all ${isSelected ? 'bg-app-primary-40 ring-2 ring-[var(--primary)]' : ''}`}>
                    {isSelected && <CheckCircleIcon className="absolute top-1.5 right-1.5 w-6 h-6 text-white bg-[var(--primary)] rounded-full" />}
                </div>
            )}
        </div>
    );
});
MediaThumb.displayName = 'MediaThumb';

const AlbumDetail: React.FC<AlbumDetailProps> = ({
    album, onBack, onAddImage, onUpdateImage, onUpdateAlbum, onUpdateAlbumViewSettings, onDeleteAlbum,
    onBatchDeleteImages, onMoveImages, isSelectionMode, setSelectionMode, onSearch, allAlbums, folders, spaces, onToast,
}) => {
    const [viewingImage, setViewingImage] = useState<Image | null>(null);
    const [editingImage, setEditingImage] = useState<Image | null>(null);
    const [isEditAlbumModalOpen, setEditAlbumModalOpen] = useState(false);
    const [isDeleteAlbumModalOpen, setDeleteAlbumModalOpen] = useState(false);
    const [isBatchDeleteModalOpen, setBatchDeleteModalOpen] = useState(false);
    const [isMoveModalOpen, setMoveModalOpen] = useState(false);
    const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
    const [isReverseOrder, setIsReverseOrder] = useState(false);
    const [showFilter, setShowFilter] = useState(false);
    const [mediaFilter, setMediaFilter] = useState<MediaFilterState>(defaultMediaFilter);

    const viewMode = album.viewSettings?.mode || 'grid';
    const gridSize = album.viewSettings?.gridSize || 3;
    const [selectedImageIds, setSelectedImageIds] = useState<Set<string>>(new Set());

    const filteredImages = useMemo(() => applyMediaFilters(album.images, mediaFilter), [album.images, mediaFilter]);
    const orderedImages = useMemo(() => (isReverseOrder ? [...filteredImages].reverse() : filteredImages), [filteredImages, isReverseOrder]);
    const visibleImages = useMemo(() => orderedImages.slice(0, visibleCount), [orderedImages, visibleCount]);
    const nextPageImageUrls = useMemo(() => orderedImages
        .slice(visibleCount, visibleCount + PAGE_SIZE)
        .filter(image => resolveMediaType(image) === 'image')
        .map(image => image.url), [orderedImages, visibleCount]);

    useEffect(() => {
        preloadImageUrls(nextPageImageUrls);
    }, [nextPageImageUrls]);

    const toggleSelectionMode = () => {
        setSelectionMode(!isSelectionMode);
        setSelectedImageIds(new Set());
    };

    const toggleViewMode = () => {
        const newMode = viewMode === 'grid' ? 'timeline' : 'grid';
        onUpdateAlbumViewSettings(album.id, { mode: newMode });
    };

    const toggleGridSize = () => {
        const sizes: GridSize[] = [2, 3, 4, 5];
        const currentIndex = sizes.indexOf(gridSize);
        const nextIndex = (currentIndex + 1) % sizes.length;
        onUpdateAlbumViewSettings(album.id, { gridSize: sizes[nextIndex] });
    };

    const handleImageClick = useCallback((image: Image) => {
        if (isSelectionMode) {
            setSelectedImageIds(prev => {
                const next = new Set(prev);
                if (next.has(image.id)) next.delete(image.id);
                else next.add(image.id);
                return next;
            });
            return;
        }
        setViewingImage(image);
    }, [isSelectionMode]);

    const handleEditSelected = () => {
        const selectedImages = album.images.filter(img => selectedImageIds.has(img.id));
        if (selectedImages.length === 1) {
            setEditingImage(selectedImages[0]);
            toggleSelectionMode();
        }
    };

    const handleConfirmBatchDelete = () => {
        onBatchDeleteImages(album.id, Array.from(selectedImageIds));
        toggleSelectionMode();
    };

    const handleConfirmMove = (targetAlbumId: string) => {
        onMoveImages(album.id, targetAlbumId, Array.from(selectedImageIds));
        toggleSelectionMode();
    };

    const handleBatchCopyLinks = () => {
        const selectedImages = album.images.filter(img => selectedImageIds.has(img.id));
        const links = selectedImages.map(img => img.url).join('\n');
        navigator.clipboard.writeText(links).then(() => {
            onToast(`${selectedImages.length} 个链接已复制`);
            toggleSelectionMode();
        }).catch(() => onToast('复制失败'));
    };

    const gridClass = useMemo(() => {
        switch (gridSize) {
            case 2: return 'grid-cols-2';
            case 3: return 'grid-cols-3';
            case 4: return 'grid-cols-4';
            case 5: return 'grid-cols-5';
            default: return 'grid-cols-3';
        }
    }, [gridSize]);

    const groupedImages = useMemo(() => {
        if (viewMode !== 'timeline') return [] as Array<[string, Image[]]>;
        const groups: { [key: string]: Image[] } = {};
        visibleImages.forEach(image => {
            const date = new Date(image.dateAdded);
            const key = `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`;
            if (!groups[key]) groups[key] = [];
            groups[key].push(image);
        });
        return Object.entries(groups);
    }, [viewMode, visibleImages]);

    const headerActions = isSelectionMode ? (
        <>
            <button onClick={handleBatchCopyLinks} disabled={selectedImageIds.size === 0} className="p-2 rounded-full hover:bg-[var(--background-alt)] text-[var(--text-secondary)] hover:text-[var(--primary)] mr-1" title="复制链接">
                <LinkIcon className="w-5 h-5" />
            </button>
            <button onClick={handleEditSelected} disabled={selectedImageIds.size !== 1} className="flex items-center space-x-1 px-3 py-1.5 text-sm font-medium text-[var(--primary)] bg-[var(--background-alt)] rounded-md disabled:opacity-50 disabled:cursor-not-allowed mr-2" title="编辑">
                <EditIcon className="w-4 h-4" />
                <span className="hidden sm:inline">编辑</span>
            </button>
            <button onClick={() => setMoveModalOpen(true)} disabled={selectedImageIds.size === 0} className="flex items-center space-x-1 px-3 py-1.5 text-sm font-medium text-[var(--primary)] bg-[var(--background-alt)] rounded-md disabled:opacity-50 disabled:cursor-not-allowed mr-2">
                <MoveIcon className="w-4 h-4" />
                <span className="hidden sm:inline">移动</span>
            </button>
            <button onClick={() => setBatchDeleteModalOpen(true)} disabled={selectedImageIds.size === 0} className="flex items-center space-x-1 px-3 py-1.5 text-sm font-medium text-red-600 bg-red-100 dark:bg-red-900/50 dark:text-red-400 rounded-md disabled:opacity-50 disabled:cursor-not-allowed">
                <DeleteIcon className="w-4 h-4" />
                <span className="hidden sm:inline">删除</span>
            </button>
            <button onClick={toggleSelectionMode} className="p-2 rounded-full hover:bg-[var(--background-alt)]">
                <CloseIcon className="w-5 h-5" />
            </button>
        </>
    ) : (
        <>
            <button onClick={onSearch} className="p-2 rounded-full hover:bg-[var(--background-alt)] text-[var(--text-secondary)] hover:text-[var(--primary)]">
                <SearchIcon className="w-5 h-5" />
            </button>
            <button onClick={toggleViewMode} className={`p-2 rounded-full hover:bg-[var(--background-alt)] ${viewMode === 'timeline' ? 'text-[var(--primary)]' : 'text-[var(--text-secondary)]'}`} title={viewMode === 'grid' ? '切换至时间线视图' : '切换至网格视图'}>
                {viewMode === 'grid' ? <TimelineIcon className="w-5 h-5" /> : <GridIcon className="w-5 h-5" />}
            </button>
            <button onClick={toggleGridSize} className="p-2 rounded-full hover:bg-[var(--background-alt)] text-[var(--text-secondary)] hover:text-[var(--primary)]">
                <GridIcon className="w-5 h-5" />
            </button>
            <button onClick={onAddImage} className="p-2 rounded-full hover:bg-[var(--background-alt)] text-[var(--text-secondary)] hover:text-[var(--primary)]"><PlusIcon className="w-5 h-5" /></button>
            <button onClick={toggleSelectionMode} className="p-2 rounded-full hover:bg-[var(--background-alt)] text-[var(--text-secondary)] hover:text-[var(--primary)]"><SelectIcon className="w-5 h-5" /></button>
            <div className="flex flex-col gap-1">
                <button onClick={() => setEditAlbumModalOpen(true)} className="p-1.5 rounded-full hover:bg-[var(--background-alt)] text-[var(--text-secondary)] hover:text-[var(--primary)]" title="编辑相册">
                    <EditIcon className="w-4 h-4" />
                </button>
                <button onClick={() => setShowFilter(prev => !prev)} className={`p-1.5 rounded-full hover:bg-[var(--background-alt)] ${showFilter ? 'text-[var(--primary)]' : 'text-[var(--text-secondary)]'}`} title="筛选">
                    <FilterIcon className="w-4 h-4" />
                </button>
            </div>
            <div className="flex flex-col gap-1">
                <button onClick={() => setDeleteAlbumModalOpen(true)} className="p-1 rounded-full hover:bg-[var(--background-alt)] text-red-500" title="删除相册">
                    <DeleteIcon className="w-4 h-4" />
                </button>
                <button onClick={() => setIsReverseOrder(prev => !prev)} className={`px-2 py-0.5 text-[10px] rounded-full border ${isReverseOrder ? 'bg-[var(--primary)] text-white border-transparent' : 'border-[var(--border)] text-[var(--text-secondary)]'}`} title="倒序">
                    倒序
                </button>
            </div>
        </>
    );

    const handleNextImage = () => {
        if (!viewingImage) return;
        const currentIndex = orderedImages.findIndex(img => img.id === viewingImage.id);
        if (currentIndex < orderedImages.length - 1) setViewingImage(orderedImages[currentIndex + 1]);
    };

    const handlePrevImage = () => {
        if (!viewingImage) return;
        const currentIndex = orderedImages.findIndex(img => img.id === viewingImage.id);
        if (currentIndex > 0) setViewingImage(orderedImages[currentIndex - 1]);
    };

    const currentIndex = viewingImage ? orderedImages.findIndex(img => img.id === viewingImage.id) : -1;
    const hasNext = currentIndex < orderedImages.length - 1;
    const hasPrev = currentIndex > 0;

    const loadMore = () => setVisibleCount(prev => prev + PAGE_SIZE);

    return (
        <>
            <Header title={isSelectionMode ? `已选择 ${selectedImageIds.size} 项` : ''} showBackButton onBack={onBack} actions={headerActions} />
            <div className="p-4 pb-20">
                <div className="mb-6">
                    <h1 className="text-2xl font-bold text-[var(--text-primary)] mb-2 break-words">{album.name}</h1>
                    <p className="text-[var(--text-secondary)] px-1 whitespace-pre-line text-base">{album.description}</p>
                </div>

                {showFilter && (
                    <div className="mb-4">
                        <MediaFilterPanel images={album.images} value={mediaFilter} onChange={setMediaFilter} />
                    </div>
                )}

                {orderedImages.length > 0 ? (
                    <>
                        {viewMode === 'grid' ? (
                            <div className={`grid ${gridClass} gap-2 transition-all duration-300`}>
                                {visibleImages.map(image => (
                                    <MediaThumb
                                        key={image.id}
                                        image={image}
                                        isSelected={selectedImageIds.has(image.id)}
                                        isSelectionMode={isSelectionMode}
                                        onOpen={handleImageClick}
                                    />
                                ))}
                            </div>
                        ) : (
                            <div className="space-y-6">
                                {groupedImages.map(([date, images]) => (
                                    <div key={date} className="animate-fade-in">
                                        <h3 className="sticky top-16 z-20 bg-app-background-90 py-2 px-1 text-sm font-bold text-[var(--primary)] mb-2 border-b border-[var(--border)] inline-block rounded-r-lg shadow-sm">{date}</h3>
                                        <div className={`grid ${gridClass} gap-2`}>
                                            {images.map(image => (
                                                <MediaThumb
                                                    key={image.id}
                                                    image={image}
                                                    isSelected={selectedImageIds.has(image.id)}
                                                    isSelectionMode={isSelectionMode}
                                                    onOpen={handleImageClick}
                                                />
                                            ))}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        {visibleCount < orderedImages.length && (
                            <div className="mt-8 text-center">
                                <button onClick={loadMore} className="px-6 py-2 bg-[var(--background-alt)] text-[var(--text-secondary)] rounded-full text-sm font-medium hover:bg-[var(--border)] transition-colors">
                                    加载更多 ({orderedImages.length - visibleCount})
                                </button>
                            </div>
                        )}
                    </>
                ) : (
                    <div className="text-center py-16 text-[var(--text-secondary)]">
                        <p>当前筛选条件下没有媒体。</p>
                        <button onClick={onAddImage} className="mt-4 px-5 py-2.5 bg-[var(--primary)] text-white font-semibold rounded-lg shadow-md hover:opacity-90 transition-opacity">添加媒体</button>
                    </div>
                )}
            </div>

            {viewingImage && (
                <ImageViewer
                    image={viewingImage}
                    albumName={album.name}
                    onClose={() => setViewingImage(null)}
                    onNext={handleNextImage}
                    onPrev={handlePrevImage}
                    hasNext={hasNext}
                    hasPrev={hasPrev}
                    onToast={onToast}
                />
            )}

            <EditAlbumModal isOpen={isEditAlbumModalOpen} onClose={() => setEditAlbumModalOpen(false)} onUpdate={(name, description, coverUrl, folderId) => onUpdateAlbum(album.id, name, description, coverUrl, folderId)} album={album} folders={folders} />
            <ConfirmDeleteModal isOpen={isDeleteAlbumModalOpen} onClose={() => setDeleteAlbumModalOpen(false)} onConfirm={() => onDeleteAlbum(album.id)} title="删除相册" message={`您确定要删除相册 "${album.name}" 吗？删除后可在回收站保留 30 天。`} />
            <ConfirmDeleteModal isOpen={isBatchDeleteModalOpen} onClose={() => setBatchDeleteModalOpen(false)} onConfirm={handleConfirmBatchDelete} title="批量删除图片" message={`您确定要删除选中的 ${selectedImageIds.size} 张图片吗？删除后可在回收站保留 30 天。`} />
            <MoveImageModal isOpen={isMoveModalOpen} onClose={() => setMoveModalOpen(false)} onMove={handleConfirmMove} albums={allAlbums} currentAlbumId={album.id} count={selectedImageIds.size} />

            {editingImage && (
                <EditImageModal
                    isOpen={!!editingImage}
                    onClose={() => setEditingImage(null)}
                    onUpdate={(title, description, url, tags, spaceIds) => onUpdateImage(album.id, editingImage.id, title, description, url, tags, spaceIds)}
                    image={editingImage}
                    albums={allAlbums}
                    spaces={spaces}
                />
            )}

        </>
    );
};

export default AlbumDetail;
