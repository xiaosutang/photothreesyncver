import React, { useEffect, useState } from 'react';
import { Album } from '../../types';
import { CloseIcon } from '../icons/CloseIcon';

interface MoveImageModalProps {
    isOpen: boolean;
    onClose: () => void;
    onMove: (targetAlbumId: string) => void;
    albums: Album[];
    currentAlbumId: string;
    count: number;
}

const MoveImageModal: React.FC<MoveImageModalProps> = ({ isOpen, onClose, onMove, albums, currentAlbumId, count }) => {
    const [selectedAlbumId, setSelectedAlbumId] = useState<string>('');
    const targetAlbums = albums.filter(a => a.id !== currentAlbumId);

    useEffect(() => {
        if (isOpen) setSelectedAlbumId('');
    }, [isOpen]);

    useEffect(() => {
        if (selectedAlbumId && !albums.some(a => a.id === selectedAlbumId && a.id !== currentAlbumId)) {
            setSelectedAlbumId('');
        }
    }, [albums, currentAlbumId, selectedAlbumId]);

    if (!isOpen) return null;

    const handleConfirm = () => {
        if (selectedAlbumId && targetAlbums.some(a => a.id === selectedAlbumId)) {
            onMove(selectedAlbumId);
            onClose();
        }
    };

    return (
        <div className="ui-modal-backdrop" onClick={onClose}>
            <div className="ui-modal-panel max-w-sm" onClick={e => e.stopPropagation()}>
                <div className="ui-modal-header">
                    <h2 className="text-base font-semibold text-[var(--text-primary)]">移动 {count} 张图片</h2>
                    <button type="button" onClick={onClose} className="ui-icon-btn" aria-label="关闭">
                        <CloseIcon className="h-5 w-5" />
                    </button>
                </div>
                <div className="p-4 sm:p-5">
                    <label htmlFor="move-target-album" className="ui-label">请选择目标相册</label>
                    <select
                        id="move-target-album"
                        value={selectedAlbumId}
                        onChange={(e) => setSelectedAlbumId(e.target.value)}
                        className="ui-input"
                    >
                        <option value="" disabled>选择相册</option>
                        {targetAlbums.map(album => (
                            <option key={album.id} value={album.id}>{album.name}</option>
                        ))}
                    </select>
                </div>
                <div className="flex justify-end gap-2 border-t border-[var(--border)] bg-[var(--background-alt)] px-4 py-3 sm:rounded-b-[20px]">
                    <button type="button" onClick={onClose} className="ui-btn ui-btn-secondary ui-btn-sm">取消</button>
                    <button type="button" onClick={handleConfirm} disabled={!selectedAlbumId} className="ui-btn ui-btn-primary ui-btn-sm">确认移动</button>
                </div>
            </div>
        </div>
    );
};

export default MoveImageModal;
