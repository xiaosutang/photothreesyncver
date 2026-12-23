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
        <div className="ui-modal-backdrop" onClick={onClose}>
            <div className="ui-modal-panel" onClick={e => e.stopPropagation()}>
                <div className="ui-modal-header">
                    <h2 className="text-base font-semibold text-[var(--text-primary)]">编辑相册信息</h2>
                    <button type="button" onClick={onClose} className="ui-icon-btn" aria-label="关闭">
                        <CloseIcon className="h-5 w-5" />
                    </button>
                </div>
                <form onSubmit={handleSubmit} className="space-y-4 p-4 sm:p-5">
                    <div>
                        <label htmlFor="edit-album-name" className="ui-label">相册名称</label>
                        <input
                            id="edit-album-name"
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            className="ui-input"
                            required
                        />
                    </div>
                    <div>
                        <label htmlFor="edit-album-folder" className="ui-label">归属文件夹</label>
                        <select
                            id="edit-album-folder"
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
                        <label htmlFor="edit-album-cover" className="ui-label">封面图片 URL（可选）</label>
                        <input
                            id="edit-album-cover"
                            type="url"
                            value={coverUrl}
                            onChange={(e) => setCoverUrl(e.target.value)}
                            placeholder="留空则使用第一张图片"
                            className="ui-input"
                        />
                    </div>
                    <div>
                        <label htmlFor="edit-album-desc" className="ui-label">描述（可选）</label>
                        <textarea
                            id="edit-album-desc"
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            rows={3}
                            className="ui-input resize-none"
                        />
                    </div>
                    <div className="flex justify-end gap-2 pt-1">
                        <button type="button" onClick={onClose} className="ui-btn ui-btn-ghost">取消</button>
                        <button type="submit" className="ui-btn ui-btn-primary">保存</button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default EditAlbumModal;
