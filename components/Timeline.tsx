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
        if (currentIndex < filteredAllImages.length - 1) {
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
    }

    const currentIndex = viewingImage ? filteredAllImages.findIndex(img => img.id === viewingImage.id) : -1;
    const hasNext = currentIndex < filteredAllImages.length - 1;
    const hasPrev = currentIndex > 0;

    const filterButton = mediaFilter && onMediaFilterChange ? (
        <button
            onClick={() => setShowFilter(prev => !prev)}
            className={`p-2 rounded-full hover:bg-[var(--background-alt)] ${showFilter ? 'text-[var(--primary)]' : 'text-[var(--text-secondary)] hover:text-[var(--primary)]'}`}
            title="筛选"
        >
            <FilterIcon className="w-5 h-5" />
        </button>
    ) : null;

    return (
        <>
            <Header
                title="时间线"
                actions={filterButton}
            />
            {showFilter && mediaFilter && onMediaFilterChange && (
                <div className="px-4 mb-2">
                    <MediaFilterPanel images={allImages} value={mediaFilter} onChange={onMediaFilterChange} />
                </div>
            )}
            <div className="p-4 space-y-8 pb-20">
                {groupedImages.length > 0 ? (
                    <>
                        {groupedImages.map(([month, images]) => (
                            // Restored content-visibility: auto.
                            <div key={month} style={{ contentVisibility: 'auto', containIntrinsicSize: '500px' }}>
                                <h2 className="text-xl font-bold mb-4 text-[var(--text-primary)]">{month}</h2>
                                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2">
                                    {images.map(image => (
                                        <div key={image.id} className="media-cell relative group aspect-square cursor-pointer" onClick={() => setViewingImage(image)}>
                                            {resolveMediaType(image) === 'video' ? (
                                                <video
                                                    src={image.url}
                                                    className="w-full h-full object-cover rounded-md transition-transform duration-300 group-hover:scale-105 bg-black"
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
                                                    className="w-full h-full object-cover rounded-md transition-transform duration-300 group-hover:scale-105"
                                                    onError={(e) => {
                                                        const target = e.target as HTMLImageElement;
                                                        target.style.display = 'none';
                                                    }}
                                                />
                                            )}
                                            {resolveMediaType(image) === 'video' && <div className="absolute top-1.5 right-1.5 px-2 py-0.5 rounded-full bg-black/50 text-white text-[10px] font-semibold">VIDEO</div>}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ))}
                        {visibleCount < filteredAllImages.length && (
                            <div className="mt-8 text-center">
                                <button 
                                    onClick={loadMore} 
                                    className="px-6 py-2 bg-[var(--background-alt)] text-[var(--text-secondary)] rounded-full text-sm font-medium hover:bg-[var(--border)] transition-colors"
                                >
                                    加载更多 ({filteredAllImages.length - visibleCount})
                                </button>
                            </div>
                        )}
                    </>
                ) : (
                    <div className="text-center py-16 text-[var(--text-secondary)]">
                        <p>这里还没有任何回忆。</p>
                        <p className="mt-2">添加一些图片或视频，开始你的故事吧！</p>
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