import React, { useState, useEffect, useRef } from 'react';
import { Album, Space } from '../../types';
import { CloseIcon } from '../icons/CloseIcon';
import ConfirmDeleteModal from './ConfirmDeleteModal';
import { getSpaceAccent, getSpaceMonogram } from '../utils/spaces';

interface AddImageModalProps {
    isOpen: boolean;
    onClose: () => void;
    onAdd: (albumId: string, url: string, title: string, description: string, tags?: string[], spaceIds?: string[]) => void;
    albumId: string | null;
    lockAlbum?: boolean;
    albums: Album[];
    spaces: Space[];
    initialSpaceIds?: string[];
    onAlbumChange: (albumId: string | null) => void;
    onCreateAlbum: () => void;
    onOpenBatchImport: (albumId: string | null, spaceIds?: string[]) => void;
    onDeleteTag: (tag: string) => void;
}

const AddImageModal: React.FC<AddImageModalProps> = ({ isOpen, onClose, onAdd, albumId, lockAlbum = false, albums, spaces, initialSpaceIds, onAlbumChange, onCreateAlbum, onOpenBatchImport, onDeleteTag }) => {
    const [url, setUrl] = useState('');
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [tagsInput, setTagsInput] = useState('');
    const [selectedAlbumId, setSelectedAlbumId] = useState<string | null>(albumId);
    const [selectedSpaceIds, setSelectedSpaceIds] = useState<string[]>(initialSpaceIds || []);

    const [isDeleteTagMode, setIsDeleteTagMode] = useState(false);
    const [deletingTag, setDeletingTag] = useState<string | null>(null);
    const longPressTimerRef = useRef<number | null>(null);
    const longPressTriggeredRef = useRef(false);

    const isAlbumLocked = lockAlbum;

    const historicalTags = React.useMemo(() => {
        const tagsSet = new Set<string>();
        albums.forEach(album => {
            album.images.forEach(img => {
                if (img.tags && Array.isArray(img.tags)) {
                    img.tags.forEach(tag => {
                        const trimmed = tag.trim();
                        if (trimmed) tagsSet.add(trimmed);
                    });
                }
            });
        });
        return Array.from(tagsSet);
    }, [albums, isOpen]);

    useEffect(() => {
        setSelectedAlbumId(albumId);
    }, [albumId, isOpen]);

    useEffect(() => {
        setSelectedSpaceIds(initialSpaceIds || []);
    }, [initialSpaceIds, isOpen]);

    useEffect(() => {
        if (!isOpen) {
            setUrl('');
            setTitle('');
            setDescription('');
            setTagsInput('');
            setSelectedSpaceIds([]);
            setIsDeleteTagMode(false);
            setDeletingTag(null);
        }
    }, [isOpen]);

    if (!isOpen) return null;

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (url.trim() && selectedAlbumId) {
            const tags = tagsInput
                .split(/\s+/)
                .map(t => t.trim())
                .filter(t => t.length > 0);
            onAdd(selectedAlbumId, url.trim(), title.trim(), description.trim(), tags, selectedSpaceIds);
            onClose();
        } else {
            alert("请确保已填写媒体 URL 并选择一个相册。");
        }
    };

    const toggleSpace = (spaceId: string) => {
        setSelectedSpaceIds(prev => prev.includes(spaceId)
            ? prev.filter(id => id !== spaceId)
            : [...prev, spaceId]);
    };

    const handleAddTagFromHistory = (tag: string) => {
        const currentTags = tagsInput.trim().split(/\s+/).filter(t => t.length > 0);
        if (!currentTags.includes(tag)) {
            currentTags.push(tag);
            setTagsInput(currentTags.join(' ') + ' ');
        }
    };

    const startDeleteTagModeLongPress = () => {
        if (isDeleteTagMode) return;
        longPressTriggeredRef.current = false;
        longPressTimerRef.current = window.setTimeout(() => {
            longPressTriggeredRef.current = true;
            setIsDeleteTagMode(true);
        }, 500);
    };

    const cancelDeleteTagModeLongPress = () => {
        if (longPressTimerRef.current) {
            clearTimeout(longPressTimerRef.current);
            longPressTimerRef.current = null;
        }
    };

    const handleTagClick = (tag: string) => {
        if (longPressTriggeredRef.current) {
            longPressTriggeredRef.current = false;
            return;
        }
        if (isDeleteTagMode) {
            setDeletingTag(tag);
        } else {
            handleAddTagFromHistory(tag);
        }
    };

    const handleCancelDeleteTag = () => {
        setDeletingTag(null);
        setIsDeleteTagMode(false);
    };

    const handleConfirmDeleteTag = () => {
        if (deletingTag) onDeleteTag(deletingTag);
        setDeletingTag(null);
        setIsDeleteTagMode(false);
    };

    const currentAlbumName = albums.find(a => a.id === selectedAlbumId)?.name || '未知相册';

    return (
        <>
            <div className="ui-modal-backdrop" onClick={onClose}>
                <div className="ui-modal-panel" onClick={e => e.stopPropagation()}>
                    <div className="ui-modal-header">
                        <h2 className="text-base font-semibold text-[var(--text-primary)]">添加新媒体</h2>
                        <button type="button" onClick={onClose} className="ui-icon-btn" aria-label="关闭">
                            <CloseIcon className="h-5 w-5" />
                        </button>
                    </div>
                    <form onSubmit={handleSubmit} className="space-y-4 p-4 sm:p-5">
                        <div>
                            <label htmlFor="image-album" className="ui-label">目标相册</label>
                            {isAlbumLocked ? (
                                <div className="flex items-center gap-2 rounded-xl border border-app-primary-30 bg-app-primary-5 px-3 py-2.5 text-sm font-medium text-[var(--primary)]">
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                    </svg>
                                    <span className="min-w-0 flex-1 truncate">{currentAlbumName}</span>
                                    <span className="shrink-0 rounded-md bg-[var(--background)] px-1.5 py-0.5 text-[10px] uppercase text-[var(--text-secondary)]">默认</span>
                                </div>
                            ) : albums.length === 0 ? (
                                <div className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--background-alt)] p-3">
                                    <p className="text-sm text-[var(--text-secondary)]">还没有相册，先创建一个「未分类」相册来保存这个媒体。</p>
                                    <button
                                        type="button"
                                        onClick={onCreateAlbum}
                                        className="ui-btn ui-btn-primary ui-btn-sm mt-2"
                                    >
                                        创建「未分类」相册
                                    </button>
                                </div>
                            ) : (
                                <select
                                    id="image-album"
                                    value={selectedAlbumId || ''}
                                    onChange={(e) => {
                                        const nextAlbumId = e.target.value || null;
                                        setSelectedAlbumId(nextAlbumId);
                                        onAlbumChange(nextAlbumId);
                                    }}
                                    className="ui-input"
                                    required
                                >
                                    <option value="" disabled>请选择一个相册</option>
                                    {albums.map(album => (
                                        <option key={album.id} value={album.id}>{album.name}</option>
                                    ))}
                                </select>
                            )}
                        </div>
                        <div>
                            <label htmlFor="image-url" className="ui-label">图片 / 视频 URL</label>
                            <input
                                id="image-url"
                                type="url"
                                value={url}
                                onChange={(e) => setUrl(e.target.value)}
                                className="ui-input"
                                placeholder="https://example.com/image.png 或 video.mp4"
                                required
                            />
                        </div>
                        <div>
                            <label htmlFor="image-title" className="ui-label">标题（可选）</label>
                            <input
                                id="image-title"
                                type="text"
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                className="ui-input"
                            />
                        </div>
                        <div>
                            <label htmlFor="image-desc" className="ui-label">描述（可选）</label>
                            <textarea
                                id="image-desc"
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                                rows={2}
                                className="ui-input resize-none"
                            />
                        </div>
                        <div>
                            <label htmlFor="image-tags" className="ui-label">
                                标签（可选，多个以空格分隔）
                            </label>
                            <input
                                id="image-tags"
                                type="text"
                                value={tagsInput}
                                onChange={(e) => setTagsInput(e.target.value)}
                                className="ui-input"
                                placeholder="例如: 名场面 开心"
                            />
                            {historicalTags.length > 0 && (
                                <div className="mt-2">
                                    <div className="mb-1.5 flex items-center justify-between">
                                        <span className="text-xs text-[var(--text-secondary)]">历史标签：</span>
                                        {isDeleteTagMode && (
                                            <span className="flex items-center gap-2">
                                                <span className="text-xs text-red-500">点按标签可删除</span>
                                                <button
                                                    type="button"
                                                    onClick={handleCancelDeleteTag}
                                                    className="text-xs font-medium text-[var(--primary)] hover:underline"
                                                >
                                                    取消
                                                </button>
                                            </span>
                                        )}
                                    </div>
                                    <div className="flex max-h-24 flex-wrap gap-1.5 overflow-y-auto">
                                        {historicalTags.map(tag => (
                                            <button
                                                key={tag}
                                                type="button"
                                                onClick={() => handleTagClick(tag)}
                                                onMouseDown={startDeleteTagModeLongPress}
                                                onMouseUp={cancelDeleteTagModeLongPress}
                                                onMouseLeave={cancelDeleteTagModeLongPress}
                                                onTouchStart={startDeleteTagModeLongPress}
                                                onTouchEnd={cancelDeleteTagModeLongPress}
                                                onTouchMove={cancelDeleteTagModeLongPress}
                                                className={isDeleteTagMode
                                                    ? "rounded-lg border border-red-500/40 bg-red-500/10 px-2 py-0.5 text-xs text-red-500 transition-colors hover:bg-red-500/20"
                                                    : "rounded-lg border border-[var(--border)] bg-[var(--background-alt)] px-2 py-0.5 text-xs text-[var(--text-secondary)] transition-colors hover:border-app-primary-50 hover:text-[var(--primary)]"}
                                            >
                                                {tag}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                        {spaces.length > 0 && (
                            <div>
                                <span className="ui-label">加入空间（可选，可多选）</span>
                                <div className="flex flex-wrap gap-1.5">
                                    {spaces.map((space, index) => {
                                        const selected = selectedSpaceIds.includes(space.id);
                                        const accent = getSpaceAccent(space, index);
                                        return (
                                            <button
                                                key={space.id}
                                                type="button"
                                                onClick={() => toggleSpace(space.id)}
                                                className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors ${selected ? 'border-transparent text-white' : 'border-[var(--border)] bg-[var(--background-alt)] text-[var(--text-secondary)] hover:border-app-primary-50'}`}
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
                                <p className="mt-1 text-[11px] text-[var(--text-secondary)]">只选空间、不填标签也可以。</p>
                            </div>
                        )}
                        <div className="flex items-center justify-between gap-2 pt-1">
                            <button type="button" onClick={() => onOpenBatchImport(selectedAlbumId, selectedSpaceIds)} className="text-sm font-medium text-[var(--primary)] hover:underline">
                                或批量导入
                            </button>
                            <button type="submit" className="ui-btn ui-btn-primary">添加</button>
                        </div>
                    </form>
                </div>
            </div>
            <ConfirmDeleteModal
                isOpen={!!deletingTag}
                onClose={handleCancelDeleteTag}
                onConfirm={handleConfirmDeleteTag}
                title="删除标签"
                message={`您确定要删除标签 "${deletingTag}" 吗？所有含有此标签的图片都会自动移除该标签。此操作无法撤销。`}
            />
        </>
    );
};

export default AddImageModal;
