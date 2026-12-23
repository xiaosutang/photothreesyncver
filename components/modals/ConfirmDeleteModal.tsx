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
        <div className="ui-modal-backdrop" onClick={onClose}>
            <div className="ui-modal-panel max-w-sm" onClick={e => e.stopPropagation()}>
                <div className="p-5">
                    <h3 className="text-base font-semibold text-[var(--text-primary)]">{title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">{message}</p>
                </div>
                <div className="flex justify-end gap-2 border-t border-[var(--border)] bg-[var(--background-alt)] px-4 py-3 sm:rounded-b-[20px]">
                    <button type="button" onClick={onClose} className="ui-btn ui-btn-secondary ui-btn-sm">取消</button>
                    <button type="button" onClick={handleConfirm} className="ui-btn ui-btn-danger ui-btn-sm">{confirmText}</button>
                </div>
            </div>
        </div>
    );
};

export default ConfirmDeleteModal;
