
import React, { useState, useEffect } from 'react';
import { Album, Folder } from '../../types';
import { CloseIcon } from '../icons/CloseIcon';

interface EditAlbumModalProps {
    isOpen: boolean;
    onClose: () => void;
    onUpdate: (name: string, description: string, coverUrl?: string, folderId?: string) => void;
    album: Album;
    folders?: Folder[];
}

const EditAlbumModal: React.FC<EditAlbumModalProps> = ({ isOpen, onClose, onUpdate, album, folders = [] }) => {
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [coverUrl, setCoverUrl] = useState('');
    const [selectedFolderId, setSelectedFolderId] = useState<string>('');

    useEffect(() => {
        if (album) {
            setName(album.name);
            setDescription(album.description);
            setCoverUrl(album.coverUrl || '');
            setSelectedFolderId(album.folderId || '');
        }
    }, [album, isOpen]);

    if (!isOpen) return null;

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (name.trim()) {
            onUpdate(name.trim(), description.trim(), coverUrl.trim() || undefined, selectedFolderId || undefined);
            onClose();
        }
    };

    return (
        <div className="fixed inset-0 bg-black/60 z-[100] flex items-center justify-center p-4" onClick={onClose}>
            <div className="bg-[var(--card)] rounded-lg shadow-xl w-full max-w-md animate-scale-in" onClick={e => e.stopPropagation()}>
                <div className="flex justify-between items-center p-4 border-b border-[var(--border)]">
                    <h2 className="text-xl font-semibold text-[var(--text-primary)]">编辑相册信息</h2>
                    <button onClick={onClose} className="p-1 rounded-full text-[var(--text-secondary)] hover:bg-[var(--background-alt)]">
                        <CloseIcon className="w-6 h-6" />
                    </button>
                </div>
                <form onSubmit={handleSubmit} className="p-6 space-y-4">
                    <div>
                        <label htmlFor="edit-album-name" className="block text-sm font-medium text-[var(--text-secondary)] mb-1">相册名称</label>
                        <input
                            id="edit-album-name"
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            className="w-full px-3 py-2 border border-[var(--border)] rounded-md bg-[var(--background-alt)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                            required
                        />
                    </div>
                    <div>
                        <label htmlFor="edit-album-folder" className="block text-sm font-medium text-[var(--text-secondary)] mb-1">归属文件夹</label>
                        <select
                            id="edit-album-folder"
                            value={selectedFolderId}
                            onChange={(e) => setSelectedFolderId(e.target.value)}
                            className="w-full px-3 py-2 border border-[var(--border)] rounded-md bg-[var(--background-alt)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                        >
                            <option value="">无 (根目录)</option>
                            {folders.map(folder => (
                                <option key={folder.id} value={folder.id}>{folder.name}</option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label htmlFor="edit-album-cover" className="block text-sm font-medium text-[var(--text-secondary)] mb-1">封面图片 URL (可选)</label>
                        <input
                            id="edit-album-cover"
                            type="url"
                            value={coverUrl}
                            onChange={(e) => setCoverUrl(e.target.value)}
                            placeholder="留空则使用第一张图片"
                            className="w-full px-3 py-2 border border-[var(--border)] rounded-md bg-[var(--background-alt)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                        />
                    </div>
                    <div>
                        <label htmlFor="edit-album-desc" className="block text-sm font-medium text-[var(--text-secondary)] mb-1">描述 (可选)</label>
                        <textarea
                            id="edit-album-desc"
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            rows={3}
                            className="w-full px-3 py-2 border border-[var(--border)] rounded-md bg-[var(--background-alt)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                        />
                    </div>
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

export default EditAlbumModal;
