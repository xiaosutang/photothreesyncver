import React, { useEffect, useMemo, useState } from 'react';
import { Album, Image } from '../types';
import Header from './Header';
import ImageViewer from './modals/ImageViewer';
import { resolveMediaType } from './utils/media';
import MediaFilterPanel from './MediaFilterPanel';
import { FilterIcon } from './icons/FilterIcon';
import { applyMediaFilters, MediaFilterState } from './utils/mediaFilter';
import { preloadImageUrls } from './utils/imagePreload';

interface TimelineProps {
    allImages: Image[];
    albums: Album[];
    onToast: (msg: string) => void;
    mediaFilter?: MediaFilterState;
    onMediaFilterChange?: (filter: MediaFilterState) => void;
}

const PAGE_SIZE = 30;

const Timeline: React.FC<TimelineProps> = ({ allImages, albums, onToast, mediaFilter, onMediaFilterChange }) => {
    const [viewingImage, setViewingImage] = useState<Image | null>(null);
    const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
    const [showFilter, setShowFilter] = useState(false);

    const filteredAllImages = useMemo(() => {
        if (!mediaFilter || !onMediaFilterChange) return allImages;
        return applyMediaFilters(allImages, mediaFilter);
    }, [allImages, mediaFilter, onMediaFilterChange]);

    const findAlbumName = (image: Image): string => {
        const album = albums.find(a => a.images.some(i => i.id === image.id));
        return album ? album.name : '未知相册';
    };

    const visibleImages = useMemo(() => {
        return filteredAllImages.slice(0, visibleCount);
    }, [filteredAllImages, visibleCount]);

    const nextPageImageUrls = useMemo(() => filteredAllImages
        .slice(visibleCount, visibleCount + PAGE_SIZE)
        .filter(image => resolveMediaType(image) === 'image')
        .map(image => image.url), [filteredAllImages, visibleCount]);

    useEffect(() => {
        preloadImageUrls(nextPageImageUrls);
    }, [nextPageImageUrls]);

    const groupedImages = useMemo(() => {
        const groups: { [key: string]: Image[] } = {};
        visibleImages.forEach(image => {
            const date = new Date(image.dateAdded);
            const key = `${date.getFullYear()}年${date.getMonth() + 1}月`;
            if (!groups[key]) {
                groups[key] = [];
            }
            groups[key].push(image);
        });
        return Object.entries(groups);
    }, [visibleImages]);

    const handleNextImage = () => {
        if (!viewingImage) return;
        const currentIndex = filteredAllImages.findIndex(img => img.id === viewingImage.id);
        if (currentIndex >= 0 && currentIndex < filteredAllImages.length - 1) {
            setViewingImage(filteredAllImages[currentIndex + 1]);
        }
    };

    const handlePrevImage = () => {
        if (!viewingImage) return;
        const currentIndex = filteredAllImages.findIndex(img => img.id === viewingImage.id);
        if (currentIndex > 0) {
            setViewingImage(filteredAllImages[currentIndex - 1]);
        }
    };

    const loadMore = () => {
        setVisibleCount(prev => prev + PAGE_SIZE);
    };

    const currentIndex = viewingImage ? filteredAllImages.findIndex(img => img.id === viewingImage.id) : -1;
    const hasNext = currentIndex >= 0 && currentIndex < filteredAllImages.length - 1;
    const hasPrev = currentIndex > 0;

    const filterButton = mediaFilter && onMediaFilterChange ? (
        <button
            type="button"
            onClick={() => setShowFilter(prev => !prev)}
            className={`ui-icon-btn ${showFilter ? 'ui-icon-btn-active' : ''}`}
            title="筛选"
            aria-label="筛选"
        >
            <FilterIcon className="h-5 w-5" />
        </button>
    ) : null;

    return (
        <>
            <Header title="时间线" actions={filterButton} />
            <div className="mx-auto w-full max-w-[1280px] px-4 pb-28 pt-4 sm:px-6 lg:px-8">
                <div className="mb-4 px-1">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.32em] text-[var(--text-secondary)]">Timeline</p>
                    <p className="mt-1 text-xs text-[var(--text-secondary)]">按月份回看所有媒体 · {filteredAllImages.length} 项</p>
                </div>

                {showFilter && mediaFilter && onMediaFilterChange && (
                    <div className="mb-4">
                        <MediaFilterPanel images={allImages} value={mediaFilter} onChange={onMediaFilterChange} />
                    </div>
                )}

                {groupedImages.length > 0 ? (
                    <div className="space-y-8">
                        {groupedImages.map(([month, images]) => (
                            <div key={month} style={{ contentVisibility: 'auto', containIntrinsicSize: '500px' }}>
                                <h2 className="mb-3 text-lg font-semibold tracking-tight text-[var(--text-primary)]">{month}</h2>
                                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6">
                                    {images.map(image => (
                                        <div key={image.id} className="media-cell group relative aspect-square cursor-pointer overflow-hidden rounded-[10px] bg-[var(--background-alt)]" onClick={() => setViewingImage(image)}>
                                            {resolveMediaType(image) === 'video' ? (
                                                <video
                                                    src={image.url}
                                                    className="h-full w-full bg-black object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                                                    muted
                                                    playsInline
                                                    preload="metadata"
                                                />
                                            ) : (
                                                <img
                                                    src={image.url}
                                                    alt={image.title}
                                                    loading="eager"
                                                    decoding="async"
                                                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                                                    onError={(e) => {
                                                        const target = e.target as HTMLImageElement;
                                                        target.style.display = 'none';
                                                    }}
                                                />
                                            )}
                                            {resolveMediaType(image) === 'video' && <div className="absolute right-1.5 top-1.5 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-semibold text-white">VIDEO</div>}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ))}
                        {visibleCount < filteredAllImages.length && (
                            <div className="pt-2 text-center">
                                <button type="button" onClick={loadMore} className="ui-btn ui-btn-secondary rounded-full">
                                    加载更多 ({filteredAllImages.length - visibleCount})
                                </button>
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border)] px-6 py-16 text-center">
                        <p className="text-sm font-medium text-[var(--text-primary)]">这里还没有任何回忆</p>
                        <p className="mt-1 text-xs text-[var(--text-secondary)]">添加一些图片或视频，开始你的故事。</p>
                    </div>
                )}
            </div>
            {viewingImage && (
                <ImageViewer
                    image={viewingImage}
                    albumName={findAlbumName(viewingImage)}
                    onClose={() => setViewingImage(null)}
                    onNext={handleNextImage}
                    onPrev={handlePrevImage}
                    hasNext={hasNext}
                    hasPrev={hasPrev}
                    onToast={onToast}
                />
            )}
        </>
    );
};

export default Timeline;
