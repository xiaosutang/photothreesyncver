import React, { useState, useMemo } from 'react';
import { Album, Image } from '../../types';
import { CloseIcon } from '../icons/CloseIcon';
import { SearchIcon } from '../icons/SearchIcon';
import { isVideoUrl, resolveMediaType } from '../utils/media';

interface SearchModalProps {
    isOpen: boolean;
    onClose: () => void;
    albums: Album[];
    scopeAlbumId?: string | null;
    onSelectAlbum: (albumId: string) => void;
    onSelectImage: (image: Image, images: Image[]) => void;
}

const SearchModal: React.FC<SearchModalProps> = ({ isOpen, onClose, albums, scopeAlbumId, onSelectAlbum, onSelectImage }) => {
    const [query, setQuery] = useState('');

    const scopedAlbums = useMemo(() => {
        if (!scopeAlbumId) return albums;
        return albums.filter(a => a.id === scopeAlbumId);
    }, [albums, scopeAlbumId]);

    const scopedAlbum = useMemo(() => {
        if (!scopeAlbumId) return null;
        return albums.find(a => a.id === scopeAlbumId) || null;
    }, [albums, scopeAlbumId]);

    const results = useMemo(() => {
        if (!query.trim()) return { albums: [], images: [] };
        const trimmedQuery = query.trim();
        const lowerQuery = trimmedQuery.toLowerCase();

        const tokens = trimmedQuery.split(/\s+/).filter(Boolean);
        const isTagSearch = tokens.length > 0 && tokens.every(token => token.startsWith('#') && token.length > 1);
        const tagTokens = isTagSearch ? tokens.map(token => token.slice(1).toLowerCase()) : [];

        if (isTagSearch) {
            const foundImages: { image: Image; albumName: string }[] = [];
            scopedAlbums.forEach(album => {
                album.images.forEach(img => {
                    const imageTags = (img.tags || []).map(tag => tag.toLowerCase());
                    if (tagTokens.every(tag => imageTags.includes(tag))) {
                        foundImages.push({ image: img, albumName: album.name });
                    }
                });
            });
            return { albums: [], images: foundImages };
        }

        const foundAlbums = scopedAlbums.filter(a =>
            a.name.toLowerCase().includes(lowerQuery) ||
            (a.description && a.description.toLowerCase().includes(lowerQuery))
        );

        const foundImages: { image: Image; albumName: string }[] = [];
        scopedAlbums.forEach(album => {
            album.images.forEach(img => {
                if ((img.title && img.title.toLowerCase().includes(lowerQuery)) ||
                    (img.description && img.description.toLowerCase().includes(lowerQuery))) {
                    foundImages.push({ image: img, albumName: album.name });
                }
            });
        });

        return { albums: foundAlbums, images: foundImages };
    }, [query, scopedAlbums]);

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[100] flex items-start justify-center bg-black/40 px-4 pt-20 backdrop-blur-sm sm:pt-24" onClick={onClose}>
            <div className="flex max-h-[80vh] w-full max-w-xl animate-scale-in flex-col overflow-hidden rounded-[20px] border border-[var(--border)] bg-[var(--card)] shadow-[var(--shadow-float)]" onClick={e => e.stopPropagation()}>
                <div className="flex items-center gap-3 border-b border-[var(--border)] px-4 py-3.5">
                    <SearchIcon className="h-5 w-5 shrink-0 text-[var(--text-secondary)]" />
                    <input
                        type="text"
                        placeholder="搜索相册、描述、图片，或 #生气 #开心..."
                        className="min-w-0 flex-1 bg-transparent text-sm text-[var(--text-primary)] outline-none placeholder:text-[var(--text-secondary)]"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        autoFocus
                    />
                    <button type="button" onClick={onClose} className="ui-icon-btn !h-8 !w-8" aria-label="关闭">
                        <CloseIcon className="h-5 w-5" />
                    </button>
                </div>
                {scopedAlbum && (
                    <div className="border-b border-[var(--border)] bg-[var(--background-alt)] px-4 py-2 text-xs text-[var(--text-secondary)]">
                        当前仅在相册「{scopedAlbum.name}」内搜索
                    </div>
                )}

                <div className="custom-scrollbar flex-1 space-y-5 overflow-y-auto p-4">
                    {query.trim() === '' ? (
                        <div className="py-10 text-center text-sm text-[var(--text-secondary)]">
                            输入关键字查找您的回忆
                        </div>
                    ) : (
                        <>
                            {(results.albums.length === 0 && results.images.length === 0) && (
                                <div className="py-10 text-center text-sm text-[var(--text-secondary)]">
                                    没有找到相关内容
                                </div>
                            )}

                            {results.albums.length > 0 && (
                                <div className="space-y-1">
                                    <h3 className="ui-section-title !mb-2">相册</h3>
                                    {results.albums.map(album => (
                                        <div
                                            key={album.id}
                                            onClick={() => { onSelectAlbum(album.id); onClose(); }}
                                            className="flex cursor-pointer items-center gap-3 rounded-xl p-2 transition-colors hover:bg-[var(--background-alt)]"
                                        >
                                            <div className="h-11 w-11 flex-shrink-0 overflow-hidden rounded-lg bg-[var(--background-alt)]">
                                                {isVideoUrl(album.coverUrl || album.images[0]?.url) ? (
                                                    <video src={album.coverUrl || album.images[0]?.url} className="h-full w-full bg-black object-cover" muted playsInline preload="metadata" />
                                                ) : (
                                                    <img src={album.coverUrl || album.images[0]?.url || '/placeholder.svg'} className="h-full w-full object-cover" alt="" />
                                                )}
                                            </div>
                                            <div className="min-w-0">
                                                <p className="truncate text-sm font-medium text-[var(--text-primary)]">{album.name}</p>
                                                <p className="text-xs text-[var(--text-secondary)]">{album.images.length} 个媒体</p>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {results.images.length > 0 && (
                                <div className="space-y-1">
                                    <h3 className="ui-section-title !mb-2">媒体</h3>
                                    {results.images.map(({ image, albumName }) => (
                                        <div
                                            key={image.id}
                                            onClick={() => { onSelectImage(image, results.images.map(result => result.image)); onClose(); }}
                                            className="flex cursor-pointer items-center gap-3 rounded-xl p-2 transition-colors hover:bg-[var(--background-alt)]"
                                        >
                                            <div className="h-11 w-11 flex-shrink-0 overflow-hidden rounded-lg bg-[var(--background-alt)]">
                                                {resolveMediaType(image) === 'video' ? (
                                                    <video src={image.url} className="h-full w-full bg-black object-cover" muted playsInline preload="metadata" />
                                                ) : (
                                                    <img src={image.url} className="h-full w-full object-cover" alt="" />
                                                )}
                                            </div>
                                            <div className="min-w-0 overflow-hidden">
                                                <p className="truncate text-sm font-medium text-[var(--text-primary)]">{image.title || '无标题'}</p>
                                                <p className="truncate text-xs text-[var(--text-secondary)]">{albumName} · {resolveMediaType(image) === 'video' ? '视频' : '图片'}</p>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

export default SearchModal;
