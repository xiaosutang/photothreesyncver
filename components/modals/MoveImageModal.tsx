
import React, { useState } from 'react';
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

    if (!isOpen) return null;

    const handleConfirm = () => {
        if (selectedAlbumId) {
            onMove(selectedAlbumId);
            onClose();
        }
    };

    return (
        <div className="fixed inset-0 bg-black/60 z-[100] flex items-center justify-center p-4" onClick={onClose}>
            <div className="bg-[var(--card)] rounded-lg shadow-xl w-full max-w-sm animate-scale-in" onClick={e => e.stopPropagation()}>
                <div className="flex justify-between items-center p-4 border-b border-[var(--border)]">
                    <h2 className="text-lg font-semibold text-[var(--text-primary)]">移动 {count} 张图片</h2>
                    <button onClick={onClose} className="p-1 rounded-full text-[var(--text-secondary)] hover:bg-[var(--background-alt)]">
                        <CloseIcon className="w-5 h-5" />
                    </button>
                </div>
                <div className="p-6">
                    <p className="text-sm text-[var(--text-secondary)] mb-4">请选择目标相册：</p>
                    <select
                        value={selectedAlbumId}
                        onChange={(e) => setSelectedAlbumId(e.target.value)}
                        className="w-full px-3 py-2 border border-[var(--border)] rounded-md bg-[var(--background-alt)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                    >
                        <option value="" disabled>选择相册</option>
                        {targetAlbums.map(album => (
                            <option key={album.id} value={album.id}>{album.name}</option>
                        ))}
                    </select>
                </div>
                <div className="flex justify-end space-x-3 bg-[var(--background-alt)] px-4 py-3 rounded-b-lg">
                    <button onClick={onClose} className="px-4 py-2 text-sm font-medium text-[var(--text-primary)] bg-[var(--card)] border border-[var(--border)] rounded-md hover:bg-[var(--background-alt)]">
                        取消
                    </button>
                    <button 
                        onClick={handleConfirm} 
                        disabled={!selectedAlbumId}
                        className="px-4 py-2 text-sm font-medium text-white bg-[var(--primary)] border border-transparent rounded-md hover:opacity-90 disabled:opacity-50"
                    >
                        确认移动
                    </button>
                </div>
            </div>
        </div>
    );
};

export default MoveImageModal;
