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
import { copyTextToClipboard } from './utils/clipboard';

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
    const mediaClass = `h-full w-full object-cover transition-transform duration-200 ${
        isSelectionMode
            ? (isSelected ? 'scale-[0.94] opacity-80' : 'group-hover:scale-[0.98]')
            : 'group-hover:scale-[1.03]'
    } ${isVideo ? 'bg-black' : 'bg-[var(--background-alt)]'}`;

    return (
        <div className="media-cell group relative aspect-square cursor-pointer overflow-hidden rounded-[10px]" onClick={() => onOpen(image)}>
            {isVideo ? (
                <video src={image.url} className={mediaClass} muted playsInline preload="metadata" />
            ) : (
                <img src={image.url} alt={image.title} loading="eager" decoding="async" className={mediaClass} />
            )}
            {isVideo && <div className="absolute left-1.5 top-1.5 z-10 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-semibold text-white">VIDEO</div>}
            {isSelectionMode && (
                <div className={`absolute inset-0 rounded-[10px] transition-all ${isSelected ? 'bg-app-primary-40 ring-2 ring-inset ring-[var(--primary)]' : ''}`}>
                    {isSelected && <CheckCircleIcon className="absolute right-1.5 top-1.5 h-6 w-6 rounded-full bg-[var(--primary)] text-white" />}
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

    const handleBatchCopyLinks = async () => {
        const selectedImages = album.images.filter(img => selectedImageIds.has(img.id));
        const links = selectedImages.map(img => img.url).join('\n');
        const copied = await copyTextToClipboard(links);
        if (copied) {
            onToast(`${selectedImages.length} 个链接已复制`);
            toggleSelectionMode();
        } else {
            onToast('复制失败');
        }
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
            <button type="button" onClick={handleBatchCopyLinks} disabled={selectedImageIds.size === 0} className="ui-icon-btn" title="复制链接">
                <LinkIcon className="h-5 w-5" />
            </button>
            <button type="button" onClick={handleEditSelected} disabled={selectedImageIds.size !== 1} className="ui-btn ui-btn-secondary ui-btn-sm">
                <EditIcon className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">编辑</span>
            </button>
            <button type="button" onClick={() => setMoveModalOpen(true)} disabled={selectedImageIds.size === 0} className="ui-btn ui-btn-secondary ui-btn-sm">
                <MoveIcon className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">移动</span>
            </button>
            <button type="button" onClick={() => setBatchDeleteModalOpen(true)} disabled={selectedImageIds.size === 0} className="ui-btn ui-btn-danger ui-btn-sm">
                <DeleteIcon className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">删除</span>
            </button>
            <button type="button" onClick={toggleSelectionMode} className="ui-icon-btn" aria-label="退出多选">
                <CloseIcon className="h-5 w-5" />
            </button>
        </>
    ) : (
        <>
            <button type="button" onClick={onSearch} className="ui-icon-btn" title="搜索" aria-label="搜索">
                <SearchIcon className="h-5 w-5" />
            </button>
            <button type="button" onClick={onAddImage} className="ui-icon-btn" title="添加媒体" aria-label="添加媒体">
                <PlusIcon className="h-5 w-5" />
            </button>
            <button type="button" onClick={toggleSelectionMode} className="ui-icon-btn" title="多选" aria-label="多选">
                <SelectIcon className="h-5 w-5" />
            </button>
        </>
    );

    const handleNextImage = () => {
        if (!viewingImage) return;
        const currentIndex = orderedImages.findIndex(img => img.id === viewingImage.id);
        if (currentIndex >= 0 && currentIndex < orderedImages.length - 1) setViewingImage(orderedImages[currentIndex + 1]);
    };

    const handlePrevImage = () => {
        if (!viewingImage) return;
        const currentIndex = orderedImages.findIndex(img => img.id === viewingImage.id);
        if (currentIndex > 0) setViewingImage(orderedImages[currentIndex - 1]);
    };

    const currentIndex = viewingImage ? orderedImages.findIndex(img => img.id === viewingImage.id) : -1;
    const hasNext = currentIndex >= 0 && currentIndex < orderedImages.length - 1;
    const hasPrev = currentIndex > 0;

    const loadMore = () => setVisibleCount(prev => prev + PAGE_SIZE);

    return (
        <>
            <Header
                title={isSelectionMode ? `已选择 ${selectedImageIds.size} 项` : '相册'}
                showBackButton
                onBack={onBack}
                actions={headerActions}
            />
            <div className="mx-auto w-full max-w-[1280px] px-4 pb-28 pt-4 sm:px-6 lg:px-8">
                <div className="mb-5">
                    <div className="flex flex-wrap items-end justify-between gap-3">
                        <div className="min-w-0">
                            <h1 className="break-words text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">{album.name}</h1>
                            {album.description && (
                                <p className="mt-2 max-w-2xl whitespace-pre-line text-sm leading-relaxed text-[var(--text-secondary)]">{album.description}</p>
                            )}
                            <p className="mt-2 text-xs text-[var(--text-secondary)]">
                                {album.images.length} 个媒体
                                {filteredImages.length !== album.images.length ? ` · 筛选出 ${filteredImages.length} 个` : ''}
                            </p>
                        </div>
                    </div>

                    {!isSelectionMode && (
                        <div className="mt-4 flex flex-wrap items-center gap-2">
                            <button type="button" onClick={toggleViewMode} className="ui-btn ui-btn-secondary ui-btn-sm" title={viewMode === 'grid' ? '切换至时间线视图' : '切换至网格视图'}>
                                {viewMode === 'grid' ? <TimelineIcon className="h-3.5 w-3.5" /> : <GridIcon className="h-3.5 w-3.5" />}
                                {viewMode === 'grid' ? '时间线视图' : '网格视图'}
                            </button>
                            <button type="button" onClick={toggleGridSize} className="ui-btn ui-btn-secondary ui-btn-sm" title="切换网格大小">
                                <GridIcon className="h-3.5 w-3.5" />
                                {gridSize} 列
                            </button>
                            <button
                                type="button"
                                onClick={() => setShowFilter(prev => !prev)}
                                className={`ui-btn ui-btn-sm ${showFilter ? 'ui-btn-primary' : 'ui-btn-secondary'}`}
                                title="筛选"
                            >
                                <FilterIcon className="h-3.5 w-3.5" />
                                筛选
                            </button>
                            <button
                                type="button"
                                onClick={() => setIsReverseOrder(prev => !prev)}
                                className={`ui-btn ui-btn-sm ${isReverseOrder ? 'ui-btn-primary' : 'ui-btn-secondary'}`}
                                title="倒序"
                            >
                                倒序
                            </button>
                            <button type="button" onClick={() => setEditAlbumModalOpen(true)} className="ui-btn ui-btn-ghost ui-btn-sm" title="编辑相册">
                                <EditIcon className="h-3.5 w-3.5" />
                                编辑相册
                            </button>
                            <button type="button" onClick={() => setDeleteAlbumModalOpen(true)} className="ui-btn ui-btn-ghost ui-btn-sm !text-red-500" title="删除相册">
                                <DeleteIcon className="h-3.5 w-3.5" />
                                删除
                            </button>
                        </div>
                    )}
                </div>

                {showFilter && (
                    <div className="mb-4">
                        <MediaFilterPanel images={album.images} value={mediaFilter} onChange={setMediaFilter} />
                    </div>
                )}

                {orderedImages.length > 0 ? (
                    <>
                        {viewMode === 'grid' ? (
                            <div className={`grid ${gridClass} gap-2`}>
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
                            <div className="space-y-7">
                                {groupedImages.map(([date, images]) => (
                                    <div key={date} className="animate-fade-in">
                                        <h3 className="ui-glass sticky top-14 z-20 mb-2 inline-block rounded-full border border-[var(--border)] px-3 py-1 text-xs font-semibold text-[var(--text-primary)]">{date}</h3>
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
                                <button type="button" onClick={loadMore} className="ui-btn ui-btn-secondary rounded-full">
                                    加载更多 ({orderedImages.length - visibleCount})
                                </button>
                            </div>
                        )}
                    </>
                ) : (
                    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border)] px-6 py-16 text-center">
                        <p className="text-sm font-medium text-[var(--text-primary)]">当前筛选条件下没有媒体</p>
                        <p className="mt-1 text-xs text-[var(--text-secondary)]">调整筛选条件，或添加新的媒体。</p>
                        <button type="button" onClick={onAddImage} className="ui-btn ui-btn-primary ui-btn-sm mt-4">添加媒体</button>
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
