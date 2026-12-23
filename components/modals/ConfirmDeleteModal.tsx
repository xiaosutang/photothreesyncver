
import React from 'react';

interface ConfirmDeleteModalProps {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: () => void;
    title: string;
    message: string;
    confirmText?: string;
}

const ConfirmDeleteModal: React.FC<ConfirmDeleteModalProps> = ({ isOpen, onClose, onConfirm, title, message, confirmText = '删除' }) => {
    if (!isOpen) return null;

    const handleConfirm = () => {
        onConfirm();
        onClose();
    };

    return (
        <div className="fixed inset-0 bg-black/60 z-[100] flex items-center justify-center p-4" onClick={onClose}>
            <div className="bg-[var(--card)] rounded-lg shadow-xl w-full max-w-sm animate-scale-in" onClick={e => e.stopPropagation()}>
                <div className="p-6">
                    <h3 className="text-lg font-semibold text-[var(--text-primary)]">{title}</h3>
                    <p className="mt-2 text-sm text-[var(--text-secondary)]">{message}</p>
                </div>
                <div className="flex justify-end space-x-3 bg-[var(--background-alt)] px-4 py-3 rounded-b-lg">
                    <button onClick={onClose} className="px-4 py-2 text-sm font-medium text-[var(--text-primary)] bg-[var(--card)] border border-[var(--border)] rounded-md hover:bg-[var(--background-alt)]">
                        取消
                    </button>
                    <button onClick={handleConfirm} className="px-4 py-2 text-sm font-medium text-white bg-red-600 border border-transparent rounded-md hover:bg-red-700">
                        {confirmText}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default ConfirmDeleteModal;
