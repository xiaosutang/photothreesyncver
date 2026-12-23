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
        <div className="ui-modal-backdrop" onClick={onClose}>
            <div className="ui-modal-panel" onClick={e => e.stopPropagation()}>
                <div className="ui-modal-header">
                    <h2 className="text-base font-semibold text-[var(--text-primary)]">创建新文件夹</h2>
                    <button type="button" onClick={onClose} className="ui-icon-btn" aria-label="关闭">
                        <CloseIcon className="h-5 w-5" />
                    </button>
                </div>
                <form onSubmit={handleSubmit} className="space-y-4 p-4 sm:p-5">
                    <div>
                        <label htmlFor="folder-name" className="ui-label">文件夹名称</label>
                        <input
                            id="folder-name"
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            className="ui-input"
                            required
                            autoFocus
                        />
                    </div>
                    <div>
                        <label htmlFor="folder-cover" className="ui-label">封面图片 URL（可选）</label>
                        <input
                            id="folder-cover"
                            type="url"
                            value={coverUrl}
                            onChange={(e) => setCoverUrl(e.target.value)}
                            placeholder="https://example.com/cover.jpg"
                            className="ui-input"
                        />
                    </div>
                    <div>
                        <label htmlFor="folder-desc" className="ui-label">描述（可选）</label>
                        <textarea
                            id="folder-desc"
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            rows={3}
                            className="ui-input resize-none"
                        />
                    </div>
                    <div className="flex justify-end gap-2 pt-1">
                        <button type="button" onClick={onClose} className="ui-btn ui-btn-ghost">取消</button>
                        <button type="submit" className="ui-btn ui-btn-primary">创建文件夹</button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default AddFolderModal;
