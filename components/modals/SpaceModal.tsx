import React, { useEffect, useState } from 'react';
import { Space } from '../../types';
import { CloseIcon } from '../icons/CloseIcon';
import { SPACE_ACCENTS } from '../utils/spaces';

interface SpaceModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSave: (name: string, description: string, coverUrl: string, accent: string) => void;
    space?: Space | null;
}

const SpaceModal: React.FC<SpaceModalProps> = ({ isOpen, onClose, onSave, space }) => {
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [coverUrl, setCoverUrl] = useState('');
    const [accent, setAccent] = useState<string>(SPACE_ACCENTS[0]);

    useEffect(() => {
        if (!isOpen) return;
        setName(space?.name || '');
        setDescription(space?.description || '');
        setCoverUrl(space?.coverUrl || '');
        setAccent(space?.accent || SPACE_ACCENTS[0]);
    }, [isOpen, space]);

    if (!isOpen) return null;

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const trimmedName = name.trim();
        if (!trimmedName) return;
        onSave(trimmedName, description.trim(), coverUrl.trim(), accent);
    };

    return (
        <div className="ui-modal-backdrop" onClick={onClose}>
            <div className="ui-modal-panel" onClick={e => e.stopPropagation()}>
                <div className="ui-modal-header">
                    <div>
                        <p className="text-[10px] font-semibold uppercase tracking-[0.3em] text-[var(--text-secondary)]">Space</p>
                        <h2 className="mt-0.5 text-base font-semibold text-[var(--text-primary)]">
                            {space ? '编辑空间' : '新建空间'}
                        </h2>
                    </div>
                    <button type="button" onClick={onClose} className="ui-icon-btn" aria-label="关闭">
                        <CloseIcon className="h-5 w-5" />
                    </button>
                </div>
                <form onSubmit={handleSubmit} className="space-y-4 p-4 sm:p-5">
                    <div>
                        <label htmlFor="space-name" className="ui-label">空间名称</label>
                        <input
                            id="space-name"
                            type="text"
                            value={name}
                            onChange={e => setName(e.target.value)}
                            className="ui-input"
                            placeholder="例如：名场面"
                            required
                        />
                    </div>
                    <div>
                        <label htmlFor="space-desc" className="ui-label">描述（可选）</label>
                        <textarea
                            id="space-desc"
                            value={description}
                            onChange={e => setDescription(e.target.value)}
                            rows={2}
                            className="ui-input resize-none"
                            placeholder="这个空间收什么"
                        />
                    </div>
                    <div>
                        <label htmlFor="space-cover" className="ui-label">封面 URL（可选）</label>
                        <input
                            id="space-cover"
                            type="url"
                            value={coverUrl}
                            onChange={e => setCoverUrl(e.target.value)}
                            className="ui-input"
                            placeholder="不填则自动使用空间内最新媒体"
                        />
                    </div>
                    <div>
                        <span className="ui-label">标记色</span>
                        <div className="flex flex-wrap gap-2">
                            {SPACE_ACCENTS.map(color => (
                                <button
                                    key={color}
                                    type="button"
                                    onClick={() => setAccent(color)}
                                    className={`h-8 w-8 rounded-full border-2 transition-transform ${accent === color ? 'scale-110 border-[var(--text-primary)]' : 'border-transparent'}`}
                                    style={{ backgroundColor: color }}
                                    aria-label={color}
                                />
                            ))}
                        </div>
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

export default SpaceModal;
