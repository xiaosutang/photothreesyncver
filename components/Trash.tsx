import React, { useEffect, useMemo, useState } from 'react';
import { TrashEntry } from '../types';
import Header from './Header';
import ConfirmDeleteModal from './modals/ConfirmDeleteModal';
import { isVideoUrl, resolveMediaType } from './utils/media';
import { getTrashRemainingDays, TRASH_RETENTION_DAYS } from './utils/trash';

interface TrashProps {
    trash: TrashEntry[];
    onBack: () => void;
    onRestore: (trashId: string) => void;
    onDeletePermanently: (trashId: string) => void;
    onEmptyTrash: () => void;
    onPurgeExpired: () => void;
}

type TrashFilter = 'all' | 'album' | 'image';

const getEntryTitle = (entry: TrashEntry): string => (
    entry.type === 'album'
        ? entry.album.name
        : (entry.image.title || '无标题媒体')
);

const getEntrySubtitle = (entry: TrashEntry): string => (
    entry.type === 'album'
        ? `${entry.album.images.length} 个媒体 · 相册`
        : `${entry.albumName} · ${resolveMediaType(entry.image) === 'video' ? '视频' : '图片'}`
);

const getEntryThumbnail = (entry: TrashEntry): string => (
    entry.type === 'album'
        ? (entry.album.coverUrl || entry.album.images[0]?.url || '/placeholder.svg')
        : entry.image.url
);

const formatDeletedAt = (isoString: string): string => {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return '未知时间';
    return date.toLocaleString('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
    });
};

const Trash: React.FC<TrashProps> = ({
    trash,
    onBack,
    onRestore,
    onDeletePermanently,
    onEmptyTrash,
    onPurgeExpired,
}) => {
    const [filter, setFilter] = useState<TrashFilter>('all');
    const [deletingEntry, setDeletingEntry] = useState<TrashEntry | null>(null);
    const [isEmptyTrashOpen, setIsEmptyTrashOpen] = useState(false);

    useEffect(() => {
        onPurgeExpired();
    }, []);

    const counts = useMemo(() => ({
        all: trash.length,
        album: trash.filter(entry => entry.type === 'album').length,
        image: trash.filter(entry => entry.type === 'image').length,
    }), [trash]);

    const filteredTrash = useMemo(
        () => filter === 'all' ? trash : trash.filter(entry => entry.type === filter),
        [filter, trash]
    );

    const filterOptions: Array<{ label: string; value: TrashFilter }> = [
        { label: `全部 ${counts.all}`, value: 'all' },
        { label: `相册 ${counts.album}`, value: 'album' },
        { label: `媒体 ${counts.image}`, value: 'image' },
    ];

    return (
        <>
            <Header
                title="回收站"
                showBackButton
                onBack={onBack}
                actions={(
                    <button
                        type="button"
                        onClick={() => setIsEmptyTrashOpen(true)}
                        disabled={trash.length === 0}
                        className="ui-btn ui-btn-danger ui-btn-sm"
                    >
                        清空
                    </button>
                )}
            />

            <div className="mx-auto w-full max-w-[1280px] px-4 pb-28 pt-4 sm:px-6 lg:px-8">
                <div className="ui-card p-4">
                    <p className="text-sm font-medium text-[var(--text-primary)]">删除的内容会保留 {TRASH_RETENTION_DAYS} 天</p>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                        过期后自动永久清理。恢复相册会连同里面的媒体一起恢复；恢复媒体会放回原相册，原相册不存在时放进「未分类」。
                    </p>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                    {filterOptions.map(option => (
                        <button
                            key={option.value}
                            type="button"
                            onClick={() => setFilter(option.value)}
                            className={`ui-chip ${filter === option.value ? 'ui-chip-active' : ''}`}
                        >
                            {option.label}
                        </button>
                    ))}
                </div>

                {filteredTrash.length > 0 ? (
                    <div className="mt-4 grid gap-3 md:grid-cols-2">
                        {filteredTrash.map(entry => {
                            const thumbnail = getEntryThumbnail(entry);
                            const isVideo = entry.type === 'album'
                                ? isVideoUrl(thumbnail)
                                : resolveMediaType(entry.image) === 'video';
                            const remainingDays = getTrashRemainingDays(entry);

                            return (
                                <div key={entry.id} className="ui-card flex gap-3 p-3">
                                    <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-[var(--background-alt)]">
                                        {isVideo ? (
                                            <video src={thumbnail} className="h-full w-full bg-black object-cover" muted playsInline preload="metadata" />
                                        ) : (
                                            <img
                                                src={thumbnail}
                                                alt=""
                                                loading="lazy"
                                                className="h-full w-full object-cover"
                                                onError={(e) => { (e.target as HTMLImageElement).src = '/placeholder.svg'; }}
                                            />
                                        )}
                                    </div>

                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <p className="truncate text-sm font-semibold text-[var(--text-primary)]">{getEntryTitle(entry)}</p>
                                                <p className="mt-0.5 truncate text-xs text-[var(--text-secondary)]">{getEntrySubtitle(entry)}</p>
                                            </div>
                                            <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                                                remainingDays <= 3
                                                    ? 'bg-red-500/10 text-red-500'
                                                    : 'bg-[var(--background-alt)] text-[var(--text-secondary)]'
                                            }`}>
                                                {remainingDays > 0 ? `剩余 ${remainingDays} 天` : '即将清理'}
                                            </span>
                                        </div>

                                        <p className="mt-1 text-[11px] text-[var(--text-secondary)]">删除于 {formatDeletedAt(entry.deletedAt)}</p>

                                        <div className="mt-2.5 flex gap-2">
                                            <button
                                                type="button"
                                                onClick={() => onRestore(entry.id)}
                                                className="ui-btn ui-btn-primary ui-btn-sm"
                                            >
                                                恢复
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setDeletingEntry(entry)}
                                                className="ui-btn ui-btn-danger ui-btn-sm"
                                            >
                                                永久删除
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                ) : (
                    <div className="mt-4 flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border)] px-6 py-16 text-center">
                        <p className="text-sm font-medium text-[var(--text-primary)]">回收站是空的</p>
                        <p className="mt-1 text-xs text-[var(--text-secondary)]">删除的相册和媒体会出现在这里。</p>
                    </div>
                )}
            </div>

            <ConfirmDeleteModal
                isOpen={!!deletingEntry}
                onClose={() => setDeletingEntry(null)}
                onConfirm={() => {
                    if (deletingEntry) onDeletePermanently(deletingEntry.id);
                    setDeletingEntry(null);
                }}
                title="永久删除"
                message={`永久删除 "${deletingEntry ? getEntryTitle(deletingEntry) : ''}"？此操作无法撤销。`}
                confirmText="永久删除"
            />

            <ConfirmDeleteModal
                isOpen={isEmptyTrashOpen}
                onClose={() => setIsEmptyTrashOpen(false)}
                onConfirm={() => {
                    onEmptyTrash();
                    setIsEmptyTrashOpen(false);
                }}
                title="清空回收站"
                message={`将永久删除回收站里的 ${trash.length} 项内容，此操作无法撤销。`}
                confirmText="清空"
            />
        </>
    );
};

export default Trash;
