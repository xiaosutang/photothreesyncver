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
        <div className="ui-modal-backdrop" onClick={onClose}>
            <div className="ui-modal-panel" onClick={e => e.stopPropagation()}>
                <div className="ui-modal-header">
                    <h2 className="text-base font-semibold text-[var(--text-primary)]">编辑文件夹</h2>
                    <button type="button" onClick={onClose} className="ui-icon-btn" aria-label="关闭">
                        <CloseIcon className="h-5 w-5" />
                    </button>
                </div>
                <form onSubmit={handleSubmit} className="space-y-4 p-4 sm:p-5">
                    <div>
                        <label htmlFor="edit-folder-name" className="ui-label">文件夹名称</label>
                        <input
                            id="edit-folder-name"
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            className="ui-input"
                            required
                        />
                    </div>
                    <div>
                        <label htmlFor="edit-folder-cover" className="ui-label">封面图片 URL（可选）</label>
                        <input
                            id="edit-folder-cover"
                            type="url"
                            value={coverUrl}
                            onChange={(e) => setCoverUrl(e.target.value)}
                            className="ui-input"
                        />
                    </div>
                    <div>
                        <label htmlFor="edit-folder-desc" className="ui-label">描述（可选）</label>
                        <textarea
                            id="edit-folder-desc"
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            rows={3}
                            className="ui-input resize-none"
                        />
                    </div>
                    <div className="flex justify-end gap-2 pt-1">
                        <button type="button" onClick={onClose} className="ui-btn ui-btn-ghost">取消</button>
                        <button type="submit" className="ui-btn ui-btn-primary">保存修改</button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default EditFolderModal;
