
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

        // Tag search: every whitespace-separated token starts with '#', e.g. "#生气 #开心".
        // All tags must be present (AND).
        const tokens = trimmedQuery.split(/\s+/).filter(Boolean);
        const isTagSearch = tokens.length > 0 && tokens.every(token => token.startsWith('#') && token.length > 1);
        const tagTokens = isTagSearch ? tokens.map(token => token.slice(1).toLowerCase()) : [];

        // If tag search, we only match images containing every requested tag. Albums won't match tags directly.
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
        <div className="fixed inset-0 bg-black/60 z-[100] flex items-start justify-center pt-20 px-4" onClick={onClose}>
            <div className="bg-[var(--card)] rounded-lg shadow-xl w-full max-w-lg animate-scale-in max-h-[80vh] flex flex-col" onClick={e => e.stopPropagation()}>
                <div className="p-4 border-b border-[var(--border)] flex items-center space-x-3">
                    <SearchIcon className="w-5 h-5 text-[var(--text-secondary)]" />
                    <input 
                        type="text" 
                        placeholder="搜索相册、描述、图片，或 #生气 #开心..." 
                        className="flex-1 bg-transparent focus:outline-none text-[var(--text-primary)]"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        autoFocus
                    />
                    <button onClick={onClose}>
                        <CloseIcon className="w-6 h-6 text-[var(--text-secondary)]" />
                    </button>
                </div>
                {scopedAlbum && (
                    <div className="px-4 py-2 border-b border-[var(--border)] text-xs text-[var(--text-secondary)] bg-app-alt-60">
                        当前仅在相册「{scopedAlbum.name}」内搜索
                    </div>
                )}
                
                <div className="overflow-y-auto p-4 space-y-6 flex-1">
                    {query.trim() === '' ? (
                        <div className="text-center text-[var(--text-secondary)] py-8">
                            输入关键字查找您的回忆
                        </div>
                    ) : (
                        <>
                            {(results.albums.length === 0 && results.images.length === 0) && (
                                <div className="text-center text-[var(--text-secondary)] py-8">
                                    没有找到相关内容
                                </div>
                            )}

                            {results.albums.length > 0 && (
                                <div className="space-y-2">
                                    <h3 className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider">相册</h3>
                                    {results.albums.map(album => (
                                        <div 
                                            key={album.id} 
                                            onClick={() => { onSelectAlbum(album.id); onClose(); }}
                                            className="flex items-center space-x-3 p-2 hover:bg-[var(--background-alt)] rounded-lg cursor-pointer transition-colors"
                                        >
                                            <div className="w-10 h-10 rounded overflow-hidden flex-shrink-0 bg-slate-200">
                                                 {isVideoUrl(album.coverUrl || album.images[0]?.url) ? (
                                                    <video src={album.coverUrl || album.images[0]?.url} className="w-full h-full object-cover bg-black" muted playsInline preload="metadata" />
                                                 ) : (
                                                    <img src={album.coverUrl || album.images[0]?.url || '/placeholder.svg'} className="w-full h-full object-cover" />
                                                 )}
                                            </div>
                                            <div>
                                                <p className="font-medium text-[var(--text-primary)]">{album.name}</p>
                                                <p className="text-xs text-[var(--text-secondary)]">{album.images.length} 个媒体</p>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {results.images.length > 0 && (
                                <div className="space-y-2">
                                    <h3 className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider">媒体</h3>
                                    {results.images.map(({image, albumName}) => (
                                        <div 
                                            key={image.id}
                                            onClick={() => { onSelectImage(image, results.images.map(result => result.image)); onClose(); }}
                                            className="flex items-center space-x-3 p-2 hover:bg-[var(--background-alt)] rounded-lg cursor-pointer transition-colors"
                                        >
                                             <div className="w-10 h-10 rounded overflow-hidden flex-shrink-0 bg-slate-200">
                                                 {resolveMediaType(image) === 'video' ? (
                                                    <video src={image.url} className="w-full h-full object-cover bg-black" muted playsInline preload="metadata" />
                                                 ) : (
                                                    <img src={image.url} className="w-full h-full object-cover" />
                                                 )}
                                            </div>
                                            <div className="overflow-hidden">
                                                <p className="font-medium text-[var(--text-primary)] truncate">{image.title || '无标题'}</p>
                                                <p className="text-xs text-[var(--text-secondary)] truncate">{albumName} · {resolveMediaType(image) === 'video' ? '视频' : '图片'}</p>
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
