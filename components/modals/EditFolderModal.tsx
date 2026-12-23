
import React, { useState, useEffect } from 'react';
import { Folder } from '../../types';
import { CloseIcon } from '../icons/CloseIcon';

interface EditFolderModalProps {
    isOpen: boolean;
    onClose: () => void;
    onUpdate: (id: string, name: string, description: string, coverUrl: string) => void;
    folder: Folder;
}

const EditFolderModal: React.FC<EditFolderModalProps> = ({ isOpen, onClose, onUpdate, folder }) => {
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [coverUrl, setCoverUrl] = useState('');

    useEffect(() => {
        if (folder) {
            setName(folder.name);
            setDescription(folder.description);
            setCoverUrl(folder.coverUrl || '');
        }
    }, [folder, isOpen]);

    if (!isOpen) return null;

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (name.trim()) {
            onUpdate(folder.id, name.trim(), description.trim(), coverUrl.trim());
            onClose();
        }
    };

    return (
        <div className="fixed inset-0 bg-black/60 z-[100] flex items-center justify-center p-4" onClick={onClose}>
            <div className="bg-[var(--card)] rounded-lg shadow-xl w-full max-w-md animate-scale-in" onClick={e => e.stopPropagation()}>
                <div className="flex justify-between items-center p-4 border-b border-[var(--border)]">
                    <h2 className="text-xl font-semibold text-[var(--text-primary)]">编辑文件夹</h2>
                    <button onClick={onClose} className="p-1 rounded-full text-[var(--text-secondary)] hover:bg-[var(--background-alt)]">
                        <CloseIcon className="w-6 h-6" />
                    </button>
                </div>
                <form onSubmit={handleSubmit} className="p-6 space-y-4">
                    <div>
                        <label htmlFor="edit-folder-name" className="block text-sm font-medium text-[var(--text-secondary)] mb-1">文件夹名称</label>
                        <input
                            id="edit-folder-name"
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            className="w-full px-3 py-2 border border-[var(--border)] rounded-md bg-[var(--background-alt)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                            required
                        />
                    </div>
                    <div>
                        <label htmlFor="edit-folder-cover" className="block text-sm font-medium text-[var(--text-secondary)] mb-1">封面图片 URL (可选)</label>
                        <input
                            id="edit-folder-cover"
                            type="url"
                            value={coverUrl}
                            onChange={(e) => setCoverUrl(e.target.value)}
                            className="w-full px-3 py-2 border border-[var(--border)] rounded-md bg-[var(--background-alt)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                        />
                    </div>
                    <div>
                        <label htmlFor="edit-folder-desc" className="block text-sm font-medium text-[var(--text-secondary)] mb-1">描述 (可选)</label>
                        <textarea
                            id="edit-folder-desc"
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            rows={3}
                            className="w-full px-3 py-2 border border-[var(--border)] rounded-md bg-[var(--background-alt)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                        />
                    </div>
                    <div className="flex justify-end pt-2">
                        <button type="submit" className="px-6 py-2 bg-[var(--primary)] text-white font-semibold rounded-lg shadow hover:opacity-90 transition-opacity">
                            保存修改
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default EditFolderModal;
