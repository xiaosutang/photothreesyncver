import React, { useMemo } from 'react';
import { Album, Image, Space } from '../types';
import Header from './Header';
import { PlusIcon } from './icons/PlusIcon';
import { EditIcon } from './icons/EditIcon';
import { DeleteIcon } from './icons/DeleteIcon';
import { resolveMediaType } from './utils/media';
import { getSpaceAccent, getSpaceMonogram } from './utils/spaces';

interface SpaceOverviewProps {
    spaces: Space[];
    albums: Album[];
    layout: 'float' | 'grid';
    onLayoutChange: (layout: 'float' | 'grid') => void;
    onBack: () => void;
    onSelectSpace: (spaceId: string) => void;
    onAddSpace: () => void;
    onEditSpace: (space: Space) => void;
    onDeleteSpace: (space: Space) => void;
}

const SpaceOverview: React.FC<SpaceOverviewProps> = ({
    spaces,
    albums,
    layout,
    onLayoutChange,
    onBack,
    onSelectSpace,
    onAddSpace,
    onEditSpace,
    onDeleteSpace,
}) => {
    const imagesBySpace = useMemo(() => {
        const map = new Map<string, Image[]>();
        spaces.forEach(space => map.set(space.id, []));
        albums.forEach(album => {
            album.images.forEach(image => {
                (image.spaceIds || []).forEach(spaceId => {
                    const list = map.get(spaceId);
                    if (list) list.push(image);
                });
            });
        });
        map.forEach(list => list.sort((a, b) => new Date(b.dateAdded).getTime() - new Date(a.dateAdded).getTime()));
        return map;
    }, [albums, spaces]);

    const isFloat = layout === 'float';

    return (
        <>
            <Header
                title="空间"
                showBackButton
                onBack={onBack}
                actions={
                    <>
                        <div className="ui-segment mr-1">
                            <button
                                type="button"
                                onClick={() => onLayoutChange('float')}
                                className={`ui-segment-btn ${isFloat ? 'ui-segment-btn-active' : ''}`}
                            >
                                漂浮
                            </button>
                            <button
                                type="button"
                                onClick={() => onLayoutChange('grid')}
                                className={`ui-segment-btn ${!isFloat ? 'ui-segment-btn-active' : ''}`}
                            >
                                网格
                            </button>
                        </div>
                        <button type="button" onClick={onAddSpace} className="ui-icon-btn" title="新建空间" aria-label="新建空间">
                            <PlusIcon className="h-5 w-5" />
                        </button>
                    </>
                }
            />

            <div className="mx-auto w-full max-w-[1280px] px-4 pb-28 pt-4 sm:px-6 lg:px-8">
                <div className="mb-7 max-w-2xl px-1">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.32em] text-[var(--text-secondary)]">Spaces</p>
                    <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">把值得留下的，放进不同的房间</h1>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                        相册负责来源，空间负责主题。一张图可以同时进入多个空间，也可以只进空间、不加标签。
                    </p>
                </div>

                <div className={`grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-4 ${isFloat ? 'space-stage' : ''}`}>
                    {spaces.map((space, index) => {
                        const images = imagesBySpace.get(space.id) || [];
                        const accent = getSpaceAccent(space, index);
                        const covers = space.coverUrl
                            ? [{ url: space.coverUrl, mediaType: 'image' as const }]
                            : images.slice(0, 4).map(image => ({ url: image.url, mediaType: resolveMediaType(image) }));
                        const featured = isFloat && index % 5 === 0;
                        const collageClass = covers.length === 1
                            ? 'grid-cols-1'
                            : covers.length === 2
                                ? 'grid-cols-2'
                                : 'grid-cols-2 grid-rows-2';

                        return (
                            <div
                                key={space.id}
                                className={`space-scene ${featured ? 'col-span-2' : ''}`}
                                style={{ marginTop: isFloat ? `${(index % 3) * 12}px` : undefined }}
                            >
                                <div
                                    className="space-tilt"
                                    style={{
                                        transform: isFloat
                                            ? `rotateX(${((index % 3) - 1) * 2.2}deg) rotateY(${(index % 2 === 0 ? 1 : -1) * 2.4}deg)`
                                            : undefined,
                                    }}
                                >
                                    <div className={isFloat ? 'space-float' : ''} style={{ animationDelay: `${index * 0.45}s` }}>
                                        <div className="group relative">
                                            <button
                                                type="button"
                                                onClick={() => onSelectSpace(space.id)}
                                                className="block w-full text-left focus:outline-none"
                                            >
                                                <div className={`ui-card relative overflow-hidden transition-transform duration-300 group-hover:-translate-y-1 ${featured ? 'aspect-[16/10]' : 'aspect-[4/3]'}`}>
                                                    {covers.length > 0 ? (
                                                        <div className={`grid h-full w-full gap-0.5 ${collageClass}`}>
                                                            {covers.map((cover, coverIndex) => (
                                                                <div
                                                                    key={`${space.id}-${coverIndex}`}
                                                                    className={`relative overflow-hidden bg-[var(--background-alt)] ${covers.length === 3 && coverIndex === 0 ? 'row-span-2' : ''}`}
                                                                >
                                                                    {cover.mediaType === 'video' ? (
                                                                        <video src={cover.url} className="h-full w-full bg-black object-cover" muted playsInline preload="metadata" />
                                                                    ) : (
                                                                        <img
                                                                            src={cover.url}
                                                                            alt=""
                                                                            loading="lazy"
                                                                            decoding="async"
                                                                            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                                                                            onError={(e) => { (e.target as HTMLImageElement).src = '/placeholder.svg'; }}
                                                                        />
                                                                    )}
                                                                </div>
                                                            ))}
                                                        </div>
                                                    ) : (
                                                        <div className="flex h-full w-full items-center justify-center bg-[var(--background-alt)]">
                                                            <span className="text-5xl font-semibold" style={{ color: accent }}>{getSpaceMonogram(space)}</span>
                                                        </div>
                                                    )}

                                                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />

                                                    <span
                                                        className="absolute left-3 top-3 flex h-8 min-w-8 items-center justify-center rounded-full px-2 text-[11px] font-semibold text-white shadow-sm"
                                                        style={{ backgroundColor: accent }}
                                                    >
                                                        {getSpaceMonogram(space)}
                                                    </span>

                                                    <div className="absolute bottom-3 left-4 right-4 text-white">
                                                        <span className="mb-1.5 block h-0.5 w-7 rounded-full" style={{ backgroundColor: accent }} />
                                                        <div className="flex items-end justify-between gap-2">
                                                            <div className="min-w-0">
                                                                <h3 className="truncate text-lg font-semibold leading-tight">{space.name}</h3>
                                                                <p className="mt-0.5 text-[11px] text-white/75">{images.length} 个媒体</p>
                                                            </div>
                                                            <span className="shrink-0 text-[11px] text-white/80">打开 →</span>
                                                        </div>
                                                    </div>
                                                </div>

                                                <p className="mt-2.5 line-clamp-2 min-h-[2.1rem] px-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                                                    {space.description || '还没有描述'}
                                                </p>
                                            </button>

                                            <div className="absolute right-2 top-2 z-10 flex gap-1 opacity-100 transition-opacity sm:pointer-events-none sm:opacity-0 sm:group-hover:pointer-events-auto sm:group-hover:opacity-100">
                                                <button
                                                    type="button"
                                                    onClick={(e) => { e.stopPropagation(); onEditSpace(space); }}
                                                    className="rounded-full bg-black/50 p-1.5 text-white backdrop-blur-sm hover:bg-black/70"
                                                    title="编辑空间"
                                                >
                                                    <EditIcon className="h-3.5 w-3.5" />
                                                </button>
                                                {!space.isSystem && (
                                                    <button
                                                        type="button"
                                                        onClick={(e) => { e.stopPropagation(); onDeleteSpace(space); }}
                                                        className="rounded-full bg-black/50 p-1.5 text-red-200 backdrop-blur-sm hover:bg-black/70"
                                                        title="删除空间"
                                                    >
                                                        <DeleteIcon className="h-3.5 w-3.5" />
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        );
                    })}

                    <button
                        type="button"
                        onClick={onAddSpace}
                        className="group flex min-h-[180px] flex-col items-center justify-center rounded-[20px] border border-dashed border-[var(--border)] bg-[var(--background-alt)] p-6 text-center transition-colors hover:border-[var(--primary)] hover:bg-[var(--card)]"
                    >
                        <span className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--card)] text-[var(--text-secondary)] transition-colors group-hover:text-[var(--primary)]">
                            <PlusIcon className="h-5 w-5" />
                        </span>
                        <span className="mt-3 text-sm font-semibold text-[var(--text-primary)]">新建空间</span>
                        <span className="mt-1 text-xs text-[var(--text-secondary)]">给自己留一个新的抽屉</span>
                    </button>
                </div>
            </div>
        </>
    );
};

export default SpaceOverview;
