import React, { useState, useEffect } from 'react';
import { Image, Album, Space } from '../../types';
import { CloseIcon } from '../icons/CloseIcon';
import { getSpaceAccent, getSpaceMonogram } from '../utils/spaces';

interface EditImageModalProps {
    isOpen: boolean;
    onClose: () => void;
    onUpdate: (title: string, description: string, url: string, tags?: string[], spaceIds?: string[]) => void;
    image: Image;
    albums: Album[];
    spaces: Space[];
}

const EditImageModal: React.FC<EditImageModalProps> = ({ isOpen, onClose, onUpdate, image, albums, spaces }) => {
    const [url, setUrl] = useState('');
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [tagsInput, setTagsInput] = useState('');
    const [selectedSpaceIds, setSelectedSpaceIds] = useState<string[]>([]);

    const historicalTags = React.useMemo(() => {
        const tagsSet = new Set<string>();
        albums.forEach((album: Album) => {
            album.images.forEach((img: Image) => {
                if (img.tags && Array.isArray(img.tags)) {
                    img.tags.forEach((tag: string) => {
                        const trimmed = tag.trim();
                        if (trimmed) tagsSet.add(trimmed);
                    });
                }
            });
        });
        return Array.from(tagsSet);
    }, [albums, isOpen]);

    useEffect(() => {
        if (image) {
            setUrl(image.url);
            setTitle(image.title);
            setDescription(image.description);
            setTagsInput(image.tags ? image.tags.join(' ') : '');
            setSelectedSpaceIds(image.spaceIds || []);
        }
    }, [image, isOpen]);

    if (!isOpen) return null;

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!url.trim()) return;
        const tags = tagsInput
            .split(/\s+/)
            .map(t => t.trim())
            .filter(t => t.length > 0);
        onUpdate(title.trim(), description.trim(), url.trim(), tags, selectedSpaceIds);
        onClose();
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

    return (
        <div className="ui-modal-backdrop" onClick={onClose}>
            <div className="ui-modal-panel" onClick={e => e.stopPropagation()}>
                <div className="ui-modal-header">
                    <h2 className="text-base font-semibold text-[var(--text-primary)]">编辑图片信息</h2>
                    <button type="button" onClick={onClose} className="ui-icon-btn" aria-label="关闭">
                        <CloseIcon className="h-5 w-5" />
                    </button>
                </div>
                <form onSubmit={handleSubmit} className="space-y-4 p-4 sm:p-5">
                    <div>
                        <label htmlFor="edit-image-url" className="ui-label">媒体链接</label>
                        <input
                            id="edit-image-url"
                            type="url"
                            value={url}
                            onChange={(e) => setUrl(e.target.value)}
                            required
                            className="ui-input"
                        />
                    </div>
                    <div>
                        <label htmlFor="edit-image-title" className="ui-label">标题（可选）</label>
                        <input
                            id="edit-image-title"
                            type="text"
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            className="ui-input"
                        />
                    </div>
                    <div>
                        <label htmlFor="edit-image-desc" className="ui-label">描述（可选）</label>
                        <textarea
                            id="edit-image-desc"
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            rows={3}
                            className="ui-input resize-none"
                        />
                    </div>
                    <div>
                        <label htmlFor="edit-image-tags" className="ui-label">
                            标签（可选，多个以空格分隔）
                        </label>
                        <input
                            id="edit-image-tags"
                            type="text"
                            value={tagsInput}
                            onChange={(e) => setTagsInput(e.target.value)}
                            className="ui-input"
                            placeholder="例如: 名场面 开心"
                        />
                        {historicalTags.length > 0 && (
                            <div className="mt-2">
                                <span className="mb-1.5 block text-xs text-[var(--text-secondary)]">历史标签：</span>
                                <div className="flex max-h-24 flex-wrap gap-1.5 overflow-y-auto">
                                    {historicalTags.map(tag => (
                                        <button
                                            key={tag}
                                            type="button"
                                            onClick={() => handleAddTagFromHistory(tag)}
                                            className="rounded-lg border border-[var(--border)] bg-[var(--background-alt)] px-2 py-0.5 text-xs text-[var(--text-secondary)] transition-colors hover:border-app-primary-50 hover:text-[var(--primary)]"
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
                            <span className="ui-label">所属空间（可选，可多选）</span>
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
                        </div>
                    )}
                    <div className="flex justify-end gap-2 pt-1">
                        <button type="button" onClick={onClose} className="ui-btn ui-btn-ghost">取消</button>
                        <button type="submit" className="ui-btn ui-btn-primary">保存</button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default EditImageModal;
