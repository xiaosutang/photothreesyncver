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
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
            <div className="w-full max-w-md max-h-[90vh] overflow-y-auto animate-scale-in rounded-xl bg-[var(--card)] shadow-xl" onClick={e => e.stopPropagation()}>
                <div className="flex items-center justify-between border-b border-[var(--border)] p-4">
                    <div>
                        <p className="text-[10px] tracking-[0.3em] text-[var(--text-secondary)]">SPACE</p>
                        <h2 className="mt-0.5 font-serif text-xl text-[var(--text-primary)]">
                            {space ? '编辑空间' : '新建空间'}
                        </h2>
                    </div>
                    <button onClick={onClose} className="rounded-full p-1 text-[var(--text-secondary)] hover:bg-[var(--background-alt)]">
                        <CloseIcon className="h-6 w-6" />
                    </button>
                </div>
                <form onSubmit={handleSubmit} className="space-y-4 p-6">
                    <div>
                        <label htmlFor="space-name" className="mb-1 block text-sm font-medium text-[var(--text-secondary)]">空间名称</label>
                        <input
                            id="space-name"
                            type="text"
                            value={name}
                            onChange={e => setName(e.target.value)}
                            className="w-full rounded-md border border-[var(--border)] bg-[var(--background-alt)] px-3 py-2 text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                            placeholder="例如：名场面"
                            required
                        />
                    </div>
                    <div>
                        <label htmlFor="space-desc" className="mb-1 block text-sm font-medium text-[var(--text-secondary)]">描述（可选）</label>
                        <textarea
                            id="space-desc"
                            value={description}
                            onChange={e => setDescription(e.target.value)}
                            rows={2}
                            className="w-full rounded-md border border-[var(--border)] bg-[var(--background-alt)] px-3 py-2 text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                            placeholder="这个空间收什么"
                        />
                    </div>
                    <div>
                        <label htmlFor="space-cover" className="mb-1 block text-sm font-medium text-[var(--text-secondary)]">封面 URL（可选）</label>
                        <input
                            id="space-cover"
                            type="url"
                            value={coverUrl}
                            onChange={e => setCoverUrl(e.target.value)}
                            className="w-full rounded-md border border-[var(--border)] bg-[var(--background-alt)] px-3 py-2 text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                            placeholder="不填则自动使用空间内最新媒体"
                        />
                    </div>
                    <div>
                        <span className="mb-2 block text-sm font-medium text-[var(--text-secondary)]">标记色</span>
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
                    <div className="flex justify-end gap-2 pt-2">
                        <button type="button" onClick={onClose} className="rounded-md bg-[var(--background-alt)] px-4 py-2 text-sm text-[var(--text-secondary)]">
                            取消
                        </button>
                        <button type="submit" className="rounded-md bg-[var(--primary)] px-6 py-2 text-sm font-semibold text-white shadow hover:opacity-90">
                            保存
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default SpaceModal;
