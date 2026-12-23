import React from 'react';
import type { SyncConflict } from '../utils/cloud';
import { formatSyncTime } from '../utils/cloud';

interface SyncConflictModalProps {
    conflict: SyncConflict | null;
    isSyncing: boolean;
    onUseCloud: () => void;
    onUseLocal: () => void;
    onClose: () => void;
}

const SyncConflictModal: React.FC<SyncConflictModalProps> = ({
    conflict,
    isSyncing,
    onUseCloud,
    onUseLocal,
    onClose,
}) => {
    if (!conflict) return null;

    const reasonText = conflict.reason === 'login'
        ? '这个账号云端已有数据，而本机也有数据。'
        : conflict.reason === 'check'
            ? '云端有新版本，同时本机也有尚未上传的修改。'
            : '上传时发现云端已被其他设备更新。';

    return (
        <div className="ui-modal-backdrop !z-[150]">
            <div className="ui-modal-panel max-w-md">
                <div className="ui-modal-header">
                    <h3 className="text-base font-semibold text-[var(--text-primary)]">云同步冲突</h3>
                </div>
                <div className="space-y-4 p-4 sm:p-5">
                    <p className="text-sm leading-relaxed text-[var(--text-secondary)]">{reasonText}</p>
                    <div className="grid grid-cols-2 gap-2.5 text-xs">
                        <div className="rounded-xl border border-[var(--border)] bg-[var(--background-alt)] p-3">
                            <p className="font-semibold text-[var(--text-primary)]">云端版本</p>
                            <p className="mt-1 text-[var(--text-secondary)]">版本 r{conflict.serverRevision}</p>
                            <p className="mt-0.5 text-[var(--text-secondary)]">更新于 {formatSyncTime(conflict.serverUpdatedAt)}</p>
                        </div>
                        <div className="rounded-xl border border-[var(--border)] bg-[var(--background-alt)] p-3">
                            <p className="font-semibold text-[var(--text-primary)]">本机数据</p>
                            <p className="mt-1 text-[var(--text-secondary)]">尚未同步到云端</p>
                            <p className="mt-0.5 text-[var(--text-secondary)]">包含当前本机全部内容</p>
                        </div>
                    </div>
                    <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
                        覆盖前会自动把当前本机数据另存为一份本地快照（gallery-sync-last-local-backup），但建议确认后再选择。选择“使用云端数据”会覆盖本机，选择“保留本机数据”会用本机覆盖云端。
                    </p>
                </div>
                <div className="flex flex-col gap-2 border-t border-[var(--border)] bg-[var(--background-alt)] px-4 py-3 sm:rounded-b-[20px]">
                    <div className="grid grid-cols-2 gap-2">
                        <button
                            type="button"
                            onClick={onUseCloud}
                            disabled={isSyncing}
                            className="ui-btn ui-btn-primary ui-btn-sm"
                        >
                            使用云端数据
                        </button>
                        <button
                            type="button"
                            onClick={onUseLocal}
                            disabled={isSyncing}
                            className="ui-btn ui-btn-secondary ui-btn-sm"
                        >
                            保留本机数据
                        </button>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={isSyncing}
                        className="ui-btn ui-btn-ghost ui-btn-sm"
                    >
                        稍后处理
                    </button>
                </div>
            </div>
        </div>
    );
};

export default SyncConflictModal;
