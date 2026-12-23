import React, { useEffect, useState } from 'react';
import { CloseIcon } from '../icons/CloseIcon';
import { Folder } from '../../types';

interface AddAlbumModalProps {
    isOpen: boolean;
    onClose: () => void;
    onAdd: (name: string, description: string, folderId?: string) => void;
    folders: Folder[];
    defaultFolderId?: string;
}

const AddAlbumModal: React.FC<AddAlbumModalProps> = ({ isOpen, onClose, onAdd, folders, defaultFolderId }) => {
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [selectedFolderId, setSelectedFolderId] = useState<string>(defaultFolderId || '');

    useEffect(() => {
        if (isOpen) {
            setSelectedFolderId(defaultFolderId || '');
        }
    }, [isOpen, defaultFolderId]);

    if (!isOpen) return null;

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (name.trim()) {
            onAdd(name.trim(), description.trim(), selectedFolderId || undefined);
            setName('');
            setDescription('');
            setSelectedFolderId('');
            onClose();
        }
    };

    return (
        <div className="ui-modal-backdrop" onClick={onClose}>
            <div className="ui-modal-panel" onClick={e => e.stopPropagation()}>
                <div className="ui-modal-header">
                    <h2 className="text-base font-semibold text-[var(--text-primary)]">创建新相册</h2>
                    <button type="button" onClick={onClose} className="ui-icon-btn" aria-label="关闭">
                        <CloseIcon className="h-5 w-5" />
                    </button>
                </div>
                <form onSubmit={handleSubmit} className="space-y-4 p-4 sm:p-5">
                    <div>
                        <label htmlFor="album-name" className="ui-label">相册名称</label>
                        <input
                            id="album-name"
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            className="ui-input"
                            required
                            autoFocus
                        />
                    </div>
                    <div>
                        <label htmlFor="album-folder" className="ui-label">归属文件夹（可选）</label>
                        <select
                            id="album-folder"
                            value={selectedFolderId}
                            onChange={(e) => setSelectedFolderId(e.target.value)}
                            className="ui-input"
                        >
                            <option value="">无（根目录）</option>
                            {folders.map(folder => (
                                <option key={folder.id} value={folder.id}>{folder.name}</option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label htmlFor="album-desc" className="ui-label">描述（可选）</label>
                        <textarea
                            id="album-desc"
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            rows={3}
                            className="ui-input resize-none"
                        />
                    </div>
                    <div className="flex justify-end gap-2 pt-1">
                        <button type="button" onClick={onClose} className="ui-btn ui-btn-ghost">取消</button>
                        <button type="submit" className="ui-btn ui-btn-primary">创建</button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default AddAlbumModal;
