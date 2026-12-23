
import React, { useState } from 'react';
import { CloseIcon } from '../icons/CloseIcon';

interface AddFolderModalProps {
    isOpen: boolean;
    onClose: () => void;
    onAdd: (name: string, description: string, coverUrl: string) => void;
}

const AddFolderModal: React.FC<AddFolderModalProps> = ({ isOpen, onClose, onAdd }) => {
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [coverUrl, setCoverUrl] = useState('');

    if (!isOpen) return null;

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (name.trim()) {
            onAdd(name.trim(), description.trim(), coverUrl.trim());
            setName('');
            setDescription('');
            setCoverUrl('');
            onClose();
        }
    };

    return (
        <div className="fixed inset-0 bg-black/60 z-[100] flex items-center justify-center p-4" onClick={onClose}>
            <div className="bg-[var(--card)] rounded-lg shadow-xl w-full max-w-md animate-scale-in" onClick={e => e.stopPropagation()}>
                <div className="flex justify-between items-center p-4 border-b border-[var(--border)]">
                    <h2 className="text-xl font-semibold text-[var(--text-primary)]">创建新文件夹</h2>
                    <button onClick={onClose} className="p-1 rounded-full text-[var(--text-secondary)] hover:bg-[var(--background-alt)]">
                        <CloseIcon className="w-6 h-6" />
                    </button>
                </div>
                <form onSubmit={handleSubmit} className="p-6 space-y-4">
                    <div>
                        <label htmlFor="folder-name" className="block text-sm font-medium text-[var(--text-secondary)] mb-1">文件夹名称</label>
                        <input
                            id="folder-name"
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            className="w-full px-3 py-2 border border-[var(--border)] rounded-md bg-[var(--background-alt)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                            required
                            autoFocus
                        />
                    </div>
                    <div>
                        <label htmlFor="folder-cover" className="block text-sm font-medium text-[var(--text-secondary)] mb-1">封面图片 URL (可选)</label>
                        <input
                            id="folder-cover"
                            type="url"
                            value={coverUrl}
                            onChange={(e) => setCoverUrl(e.target.value)}
                            placeholder="https://example.com/cover.jpg"
                            className="w-full px-3 py-2 border border-[var(--border)] rounded-md bg-[var(--background-alt)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                        />
                    </div>
                    <div>
                        <label htmlFor="folder-desc" className="block text-sm font-medium text-[var(--text-secondary)] mb-1">描述 (可选)</label>
                        <textarea
                            id="folder-desc"
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            rows={3}
                            className="w-full px-3 py-2 border border-[var(--border)] rounded-md bg-[var(--background-alt)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                        />
                    </div>
                    <div className="flex justify-end pt-2">
                        <button type="submit" className="px-6 py-2 bg-[var(--primary)] text-white font-semibold rounded-lg shadow hover:opacity-90 transition-opacity">
                            创建文件夹
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default AddFolderModal;
