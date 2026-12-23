import React, { useEffect, useMemo, useState } from 'react';
import { Album, Image, Space } from '../types';
import Header from './Header';
import ImageViewer from './modals/ImageViewer';
import EditImageModal from './modals/EditImageModal';
import ConfirmDeleteModal from './modals/ConfirmDeleteModal';
import MediaFilterPanel from './MediaFilterPanel';
import { PlusIcon } from './icons/PlusIcon';
import { FilterIcon } from './icons/FilterIcon';
import { EditIcon } from './icons/EditIcon';
import { CloseIcon } from './icons/CloseIcon';
import { applyMediaFilters, defaultMediaFilter, MediaFilterState } from './utils/mediaFilter';
import { resolveMediaType } from './utils/media';
import { preloadImageUrls } from './utils/imagePreload';
import { getSpaceAccent, getSpaceMonogram } from './utils/spaces';

interface SpaceDetailProps {
    space: Space;
    albums: Album[];
    spaces: Space[];
    onBack: () => void;
    onAddImage: () => void;
    onUpdateImage: (albumId: string, imageId: string, title: string, description: string, url: string, tags?: string[], spaceIds?: string[]) => void;
    onRemoveFromSpace: (albumId: string, imageId: string) => void;
    onToast: (msg: string) => void;
}

interface SpaceEntry {
    image: Image;
    albumId: string;
    albumName: string;
}

const PAGE_SIZE = 24;

const SpaceDetail: React.FC<SpaceDetailProps> = ({
    space,
    albums,
    spaces,
    onBack,
    onAddImage,
    onUpdateImage,
    onRemoveFromSpace,
    onToast,
}) => {
    const [showFilter, setShowFilter] = useState(false);
    const [mediaFilter, setMediaFilter] = useState<MediaFilterState>(defaultMediaFilter);
    const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
    const [viewingImage, setViewingImage] = useState<Image | null>(null);
    const [editingEntry, setEditingEntry] = useState<SpaceEntry | null>(null);
    const [deletingEntry, setDeletingEntry] = useState<SpaceEntry | null>(null);

    const entries = useMemo(() => {
        const result: SpaceEntry[] = [];
        albums.forEach(album => {
            album.images.forEach(image => {
                if (image.spaceIds?.includes(space.id)) {
                    result.push({ image, albumId: album.id, albumName: album.name });
                }
            });
        });
        return result.sort((a, b) => new Date(b.image.dateAdded).getTime() - new Date(a.image.dateAdded).getTime());
    }, [albums, space.id]);

    const albumOptions = useMemo(() => {
        const map = new Map<string, string>();
        entries.forEach(entry => map.set(entry.albumId, entry.albumName));
        return Array.from(map, ([id, name]) => ({ id, name }));
    }, [entries]);

    const scopedEntries = useMemo(() => (
        mediaFilter.albumId
            ? entries.filter(entry => entry.albumId === mediaFilter.albumId)
            : entries
    ), [entries, mediaFilter.albumId]);

    const filteredEntries = useMemo(() => {
        const allowed = new Set(applyMediaFilters(scopedEntries.map(entry => entry.image), mediaFilter).map(image => image.id));
        return scopedEntries.filter(entry => allowed.has(entry.image.id));
    }, [scopedEntries, mediaFilter]);

    const visibleEntries = useMemo(() => filteredEntries.slice(0, visibleCount), [filteredEntries, visibleCount]);
    const nextPageImageUrls = useMemo(() => filteredEntries
        .slice(visibleCount, visibleCount + PAGE_SIZE)
        .filter(entry => resolveMediaType(entry.image) === 'image')
        .map(entry => entry.image.url), [filteredEntries, visibleCount]);

    useEffect(() => {
        setVisibleCount(PAGE_SIZE);
    }, [mediaFilter, space.id]);

    useEffect(() => {
        preloadImageUrls(nextPageImageUrls);
    }, [nextPageImageUrls]);

    const accent = getSpaceAccent(space, spaces.findIndex(item => item.id === space.id));
    const covers = entries.slice(0, 4);

    const currentIndex = viewingImage ? filteredEntries.findIndex(entry => entry.image.id === viewingImage.id) : -1;
    const hasNext = currentIndex >= 0 && currentIndex < filteredEntries.length - 1;
    const hasPrev = currentIndex > 0;
    const viewingEntry = viewingImage ? filteredEntries.find(entry => entry.image.id === viewingImage.id) : null;

    const handleNextImage = () => {
        if (!viewingImage || currentIndex < 0 || currentIndex >= filteredEntries.length - 1) return;
        setViewingImage(filteredEntries[currentIndex + 1].image);
    };

    const handlePrevImage = () => {
        if (!viewingImage || currentIndex <= 0) return;
        setViewingImage(filteredEntries[currentIndex - 1].image);
    };

    const handleConfirmRemove = () => {
        if (!deletingEntry) return;
        onRemoveFromSpace(deletingEntry.albumId, deletingEntry.image.id);
        setDeletingEntry(null);
    };

    return (
        <>
            <Header
                title={space.name}
                showBackButton
                onBack={onBack}
                actions={
                    <>
                        <button
                            onClick={() => setShowFilter(prev => !prev)}
                            className={`rounded-full p-2 hover:bg-[var(--background-alt)] ${showFilter ? 'text-[var(--primary)]' : 'text-[var(--text-secondary)]'}`}
                            title="筛选"
                        >
                            <FilterIcon className="h-5 w-5" />
                        </button>
                        <button onClick={onAddImage} className="rounded-full p-2 text-[var(--text-secondary)] hover:bg-[var(--background-alt)] hover:text-[var(--primary)]" title="添加媒体">
                            <PlusIcon className="h-5 w-5" />
                        </button>
                    </>
                }
            />

            <div className="px-4 pb-24">
                <div
                    className="relative mt-2 overflow-hidden rounded-[24px] border border-[var(--border)] bg-[var(--card)] p-5 shadow-[0_20px_45px_-32px_rgba(15,23,42,0.5)]"
                    style={{ background: `linear-gradient(135deg, ${accent}1f, var(--card) 58%)` }}
                >
                    <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0">
                            <span
                                className="flex h-10 w-10 items-center justify-center rounded-full text-xs font-semibold text-white shadow-sm"
                                style={{ backgroundColor: accent }}
                            >
                                {getSpaceMonogram(space)}
                            </span>
                            <h1 className="mt-3 font-serif text-3xl text-[var(--text-primary)]">{space.name}</h1>
                            <p className="mt-1 max-w-xl whitespace-pre-line text-sm leading-relaxed text-[var(--text-secondary)]">
                                {space.description || '这个空间还没有描述。'}
                            </p>
                            <p className="mt-3 text-xs text-[var(--text-secondary)]">{entries.length} 个媒体 · 来自 {new Set(entries.map(entry => entry.albumId)).size} 个相册</p>
                        </div>
                        <div className="hidden shrink-0 grid-cols-2 gap-1 sm:grid">
                            {covers.map((entry, index) => (
                                <div key={`${entry.image.id}-${index}`} className="h-14 w-14 overflow-hidden rounded-xl bg-[var(--background-alt)]">
                                    {resolveMediaType(entry.image) === 'video' ? (
                                        <video src={entry.image.url} className="h-full w-full object-cover" muted playsInline preload="metadata" />
                                    ) : (
                                        <img src={entry.image.url} alt="" loading="eager" decoding="async" className="h-full w-full object-cover" />
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                {showFilter && (
                    <div className="mt-4">
                        <MediaFilterPanel
                            images={scopedEntries.map(entry => entry.image)}
                            value={mediaFilter}
                            onChange={setMediaFilter}
                            albumOptions={albumOptions}
                        />
                    </div>
                )}

                <div className="mt-5 flex items-center justify-between">
                    <p className="text-xs text-[var(--text-secondary)]">
                        {filteredEntries.length === entries.length
                            ? `共 ${entries.length} 个媒体`
                            : `筛选出 ${filteredEntries.length} / ${entries.length} 个媒体`}
                    </p>
                    <button onClick={onAddImage} className="text-xs font-medium text-[var(--primary)] hover:underline">添加媒体</button>
                </div>

                {filteredEntries.length > 0 ? (
                    <>
                        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
                            {visibleEntries.map(entry => {
                                const image = entry.image;
                                const isVideo = resolveMediaType(image) === 'video';
                                return (
                                    <div key={image.id} className="media-cell group relative aspect-square cursor-pointer overflow-hidden rounded-xl bg-[var(--background-alt)]" onClick={() => setViewingImage(image)}>
                                        {isVideo ? (
                                            <video src={image.url} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" muted playsInline preload="metadata" />
                                        ) : (
                                            <img src={image.url} alt={image.title} loading="eager" decoding="async" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
                                        )}
                                        {isVideo && <span className="absolute left-1.5 top-1.5 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-semibold text-white">VIDEO</span>}
                                        {image.tags && image.tags.length > 0 && (
                                            <span className="absolute bottom-1.5 left-1.5 max-w-[70%] truncate rounded-full bg-black/45 px-2 py-0.5 text-[10px] text-white/90">#{image.tags[0]}</span>
                                        )}
                                        <div className="absolute right-1.5 top-1.5 flex gap-1 opacity-100 transition-opacity sm:pointer-events-none sm:opacity-0 sm:group-hover:pointer-events-auto sm:group-hover:opacity-100">
                                            <button
                                                onClick={(e) => { e.stopPropagation(); setEditingEntry(entry); }}
                                                className="rounded-full bg-black/60 p-1.5 text-white hover:bg-black/75"
                                                title="编辑"
                                            >
                                                <EditIcon className="h-3.5 w-3.5" />
                                            </button>
                                            <button
                                                onClick={(e) => { e.stopPropagation(); setDeletingEntry(entry); }}
                                                className="rounded-full bg-black/60 p-1.5 text-white hover:bg-black/75"
                                                title="移出空间"
                                            >
                                                <CloseIcon className="h-3.5 w-3.5" />
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        {visibleCount < filteredEntries.length && (
                            <div className="mt-8 text-center">
                                <button onClick={() => setVisibleCount(prev => prev + PAGE_SIZE)} className="rounded-full bg-[var(--background-alt)] px-6 py-2 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--border)]">
                                    加载更多 ({filteredEntries.length - visibleCount})
                                </button>
                            </div>
                        )}
                    </>
                ) : (
                    <div className="py-16 text-center text-[var(--text-secondary)]">
                        <p className="font-serif text-lg text-[var(--text-primary)]">这个空间还是空的</p>
                        <p className="mt-1 text-sm">添加媒体时勾选“{space.name}”，它就会出现在这里。</p>
                        <button onClick={onAddImage} className="mt-5 rounded-lg bg-[var(--primary)] px-5 py-2.5 font-semibold text-white shadow-md transition-opacity hover:opacity-90">添加媒体</button>
                    </div>
                )}
            </div>

            {viewingImage && viewingEntry && (
                <ImageViewer
                    image={viewingImage}
                    albumName={viewingEntry.albumName}
                    onClose={() => setViewingImage(null)}
                    onNext={handleNextImage}
                    onPrev={handlePrevImage}
                    hasNext={hasNext}
                    hasPrev={hasPrev}
                    onToast={onToast}
                />
            )}

            {editingEntry && (
                <EditImageModal
                    isOpen={!!editingEntry}
                    onClose={() => setEditingEntry(null)}
                    onUpdate={(title, description, url, tags, spaceIds) => onUpdateImage(editingEntry.albumId, editingEntry.image.id, title, description, url, tags, spaceIds)}
                    image={editingEntry.image}
                    albums={albums}
                    spaces={spaces}
                />
            )}

            <ConfirmDeleteModal
                isOpen={!!deletingEntry}
                onClose={() => setDeletingEntry(null)}
                onConfirm={handleConfirmRemove}
                title="移出空间"
                message={`将 "${deletingEntry?.image.title || '这个媒体'}" 从「${space.name}」移出？原相册中的媒体不会被删除。`}
                confirmText="移出"
            />
        </>
    );
};

export default SpaceDetail;
