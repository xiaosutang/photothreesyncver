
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

    // Collect all unique historical tags from all albums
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
        <div className="fixed inset-0 bg-black/60 z-[100] flex items-center justify-center p-4" onClick={onClose}>
            <div className="bg-[var(--card)] rounded-lg shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto animate-scale-in" onClick={e => e.stopPropagation()}>
                <div className="flex justify-between items-center p-4 border-b border-[var(--border)]">
                    <h2 className="text-xl font-semibold text-[var(--text-primary)]">编辑图片信息</h2>
                    <button onClick={onClose} className="p-1 rounded-full text-[var(--text-secondary)] hover:bg-[var(--background-alt)]">
                        <CloseIcon className="w-6 h-6" />
                    </button>
                </div>
                <form onSubmit={handleSubmit} className="p-6 space-y-4">
                    <div>
                        <label htmlFor="edit-image-url" className="block text-sm font-medium text-[var(--text-secondary)] mb-1">媒体链接</label>
                        <input
                            id="edit-image-url"
                            type="url"
                            value={url}
                            onChange={(e) => setUrl(e.target.value)}
                            required
                            className="w-full px-3 py-2 border border-[var(--border)] rounded-md bg-[var(--background-alt)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                        />
                    </div>
                    <div>
                        <label htmlFor="edit-image-title" className="block text-sm font-medium text-[var(--text-secondary)] mb-1">标题 (可选)</label>
                        <input
                            id="edit-image-title"
                            type="text"
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            className="w-full px-3 py-2 border border-[var(--border)] rounded-md bg-[var(--background-alt)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                        />
                    </div>
                    <div>
                        <label htmlFor="edit-image-desc" className="block text-sm font-medium text-[var(--text-secondary)] mb-1">描述 (可选)</label>
                        <textarea
                            id="edit-image-desc"
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            rows={3}
                            className="w-full px-3 py-2 border border-[var(--border)] rounded-md bg-[var(--background-alt)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                        />
                    </div>
                    <div>
                        <label htmlFor="edit-image-tags" className="block text-sm font-medium text-[var(--text-secondary)] mb-1">
                            标签 (可选，多个以空格分隔)
                        </label>
                        <input
                            id="edit-image-tags"
                            type="text"
                            value={tagsInput}
                            onChange={(e) => setTagsInput(e.target.value)}
                            className="w-full px-3 py-2 border border-[var(--border)] rounded-md bg-[var(--background-alt)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                            placeholder="例如: 名场面 开心"
                        />
                        {historicalTags.length > 0 && (
                            <div className="mt-2">
                                <span className="text-xs text-[var(--text-secondary)] block mb-1">历史标签:</span>
                                <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto">
                                    {historicalTags.map(tag => (
                                        <button
                                            key={tag}
                                            type="button"
                                            onClick={() => handleAddTagFromHistory(tag)}
                                            className="px-2 py-0.5 text-xs bg-[var(--background-alt)] text-[var(--text-secondary)] rounded border border-[var(--border)] hover:border-[var(--primary)] hover:text-[var(--primary)] transition-colors"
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
                            <span className="mb-1 block text-sm font-medium text-[var(--text-secondary)]">所属空间（可选，可多选）</span>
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
                    <div className="flex justify-end pt-2">
                        <button type="submit" className="px-6 py-2 bg-[var(--primary)] text-white font-semibold rounded-lg shadow hover:opacity-90 transition-opacity">
                            保存
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default EditImageModal;
