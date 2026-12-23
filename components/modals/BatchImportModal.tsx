
import React, { useState, useEffect } from 'react';
import { Album, Space } from '../../types';
import { CloseIcon } from '../icons/CloseIcon';
import { getSpaceAccent, getSpaceMonogram } from '../utils/spaces';

interface BatchImportModalProps {
    isOpen: boolean;
    onClose: () => void;
    onBatchAdd: (albumId: string, urls: string[], spaceIds?: string[]) => void;
    albums: Album[];
    spaces: Space[];
    initialAlbumId: string | null;
    initialSpaceIds?: string[];
}

const BatchImportModal: React.FC<BatchImportModalProps> = ({ isOpen, onClose, onBatchAdd, albums, spaces, initialAlbumId, initialSpaceIds }) => {
    const [urlsText, setUrlsText] = useState('');
    const [selectedAlbumId, setSelectedAlbumId] = useState<string | null>(initialAlbumId);
    const [selectedSpaceIds, setSelectedSpaceIds] = useState<string[]>(initialSpaceIds || []);
    
    useEffect(() => {
        setSelectedAlbumId(initialAlbumId);
    }, [initialAlbumId, isOpen]);

    useEffect(() => {
        setSelectedSpaceIds(initialSpaceIds || []);
    }, [initialSpaceIds, isOpen]);
    
    useEffect(() => {
        if (!isOpen) {
            setUrlsText('');
            setSelectedSpaceIds([]);
        }
    }, [isOpen]);

    if (!isOpen) return null;

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const urls = urlsText.split('\n').map(url => url.trim()).filter(url => url.length > 0 && (url.startsWith('http://') || url.startsWith('https://')));
        
        if (urls.length > 0 && selectedAlbumId) {
            onBatchAdd(selectedAlbumId, urls, selectedSpaceIds);
            onClose();
        } else {
            alert("请确保已粘贴有效的媒体 URL 并选择一个相册。");
        }
    };

    const toggleSpace = (spaceId: string) => {
        setSelectedSpaceIds(prev => prev.includes(spaceId)
            ? prev.filter(id => id !== spaceId)
            : [...prev, spaceId]);
    };

    return (
        <div className="fixed inset-0 bg-black/60 z-[100] flex items-center justify-center p-4" onClick={onClose}>
            <div className="bg-[var(--card)] rounded-lg shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto animate-scale-in" onClick={e => e.stopPropagation()}>
                <div className="flex justify-between items-center p-4 border-b border-[var(--border)]">
                    <h2 className="text-xl font-semibold text-[var(--text-primary)]">批量导入媒体</h2>
                    <button onClick={onClose} className="p-1 rounded-full text-[var(--text-secondary)] hover:bg-[var(--background-alt)]">
                        <CloseIcon className="w-6 h-6" />
                    </button>
                </div>
                <form onSubmit={handleSubmit} className="p-6 space-y-4">
                     <div>
                        <label htmlFor="batch-image-album" className="block text-sm font-medium text-[var(--text-secondary)] mb-1">选择相册</label>
                        <select
                            id="batch-image-album"
                            value={selectedAlbumId || ''}
                            onChange={(e) => setSelectedAlbumId(e.target.value)}
                            className="w-full px-3 py-2 border border-[var(--border)] rounded-md bg-[var(--background-alt)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                            required
                        >
                            <option value="" disabled>请选择一个相册</option>
                            {albums.map(album => (
                                <option key={album.id} value={album.id}>{album.name}</option>
                            ))}
                        </select>
                    </div>
                    {spaces.length > 0 && (
                        <div>
                            <span className="mb-1 block text-sm font-medium text-[var(--text-secondary)]">加入空间（可选，可多选）</span>
                            <div className="flex flex-wrap gap-1.5">
                                {spaces.map((space, index) => {
                                    const selected = selectedSpaceIds.includes(space.id);
                                    const accent = getSpaceAccent(space, index);
                                    return (
                                        <button
                                            key={space.id}
                                            type="button"
                                            onClick={() => toggleSpace(space.id)}
                                            className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors ${selected ? 'border-transparent text-white' : 'border-[var(--border)] bg-[var(--background-alt)] text-[var(--text-secondary)] hover:border-[var(--primary)]'}`}
                                            style={selected ? { backgroundColor: accent } : undefined}
                                        >
                                            <span className={`flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-semibold ${selected ? 'bg-white/25 text-white' : 'bg-[var(--card)]'}`}>
                                                {getSpaceMonogram(space)}
                                            </span>
                                            {space.name}
                                            {selected ? ' ✓' : ''}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    )}
                    <div>
                        <label htmlFor="image-urls" className="block text-sm font-medium text-[var(--text-secondary)] mb-1">图片 / 视频 URL (每行一个)</label>
                        <textarea
                            id="image-urls"
                            value={urlsText}
                            onChange={(e) => setUrlsText(e.target.value)}
                            rows={8}
                            className="w-full px-3 py-2 border border-[var(--border)] rounded-md bg-[var(--background-alt)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)] font-mono text-sm"
                            placeholder="https://example.com/image1.png&#10;https://example.com/video1.mp4"
                            required
                        />
                    </div>
                    <div className="flex justify-end pt-2">
                        <button type="submit" className="px-6 py-2 bg-[var(--primary)] text-white font-semibold rounded-lg shadow hover:opacity-90 transition-colors">
                            导入
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default BatchImportModal;
