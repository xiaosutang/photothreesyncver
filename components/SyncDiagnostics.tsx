import React, { useEffect, useMemo, useState } from 'react';
import type { CloudSyncApi } from './hooks/useCloudSync';
import { buildBackupSnapshot } from './utils/backup';
import { formatSyncTime } from './utils/cloud';
import {
  formatBytes,
  summarizeSnapshot,
  type CloudCompareResult,
  type SnapshotSummary,
} from './utils/syncDiagnostics';

interface SyncDiagnosticsProps {
  cloud: CloudSyncApi;
}

const SummaryGrid: React.FC<{ summary: SnapshotSummary }> = ({ summary }) => {
  const items: Array<{ label: string; value: string }> = [
    { label: '相册', value: `${summary.albums} 个` },
    { label: '图片', value: `${summary.images} 张` },
    { label: '视频', value: `${summary.videos} 个` },
    { label: '文件夹', value: `${summary.folders} 个` },
    { label: '空间', value: `${summary.spaces} 个` },
    { label: '回收站', value: `${summary.trash} 项` },
    { label: '等级', value: `Lv.${summary.level} · ${summary.totalXp} XP` },
    { label: '签到', value: `${summary.checkInDays} 天` },
    { label: '经验记录', value: `${summary.xpHistoryCount} 条` },
    { label: '快照大小', value: formatBytes(summary.sizeBytes) },
  ];

  return (
    <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
      {items.map((item) => (
        <div key={item.label} className="rounded-lg border border-[var(--border)] bg-[var(--card)] px-2.5 py-2">
          <p className="text-[10px] text-[var(--text-secondary)]">{item.label}</p>
          <p className="mt-0.5 truncate text-[11px] font-medium text-[var(--text-primary)]">{item.value}</p>
        </div>
      ))}
    </div>
  );
};

const SyncDiagnostics: React.FC<SyncDiagnosticsProps> = ({ cloud }) => {
  const [refreshKey, setRefreshKey] = useState(0);
  const [comparing, setComparing] = useState(false);
  const [compareError, setCompareError] = useState('');
  const [comparison, setComparison] = useState<CloudCompareResult | null>(null);
  const [showOnlyDiff, setShowOnlyDiff] = useState(true);

  useEffect(() => {
    const bump = () => setRefreshKey((key) => key + 1);
    window.addEventListener('gallery-local-change', bump);
    window.addEventListener('storage', bump);
    return () => {
      window.removeEventListener('gallery-local-change', bump);
      window.removeEventListener('storage', bump);
    };
  }, []);

  const localSummary = useMemo(
    () => summarizeSnapshot(buildBackupSnapshot({ includeWebdav: true })),
    [refreshKey, cloud.meta?.dirty, cloud.meta?.lastSyncedAt, cloud.status?.revision, cloud.lastPushResult]
  );

  const handleCompare = async () => {
    if (comparing) return;
    setComparing(true);
    setCompareError('');
    try {
      const result = await cloud.compareCloud();
      setComparison(result);
    } catch (error) {
      setCompareError(error instanceof Error && error.message ? error.message : '对比云端内容失败');
    } finally {
      setComparing(false);
    }
  };

  const pushResult = cloud.lastPushResult;
  const cloudRevision = cloud.status?.revision ?? cloud.meta?.baseRevision ?? 0;
  const updatedByThisDevice = cloud.status?.updatedByDevice
    ? cloud.status.updatedByDevice === cloud.deviceId
      ? '本机'
      : '其他设备'
    : '未知';
  const visibleFields = comparison
    ? (showOnlyDiff ? comparison.fields.filter((field) => field.status === 'different') : comparison.fields)
    : [];
  const diffCount = comparison ? comparison.fields.filter((field) => field.status === 'different').length : 0;

  return (
    <div className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--background-alt)] p-3">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[var(--text-primary)]">备份与同步诊断</p>
          <p className="mt-0.5 text-[10px] text-[var(--text-secondary)]">查看本机快照、云端版本和逐项差异</p>
        </div>
        <button
          type="button"
          onClick={() => setRefreshKey((key) => key + 1)}
          className="ui-btn ui-btn-secondary ui-btn-sm shrink-0"
        >
          刷新本机统计
        </button>
      </div>

      <div>
        <p className="mb-1.5 text-[11px] font-medium text-[var(--text-primary)]">本机快照</p>
        {localSummary ? (
          <SummaryGrid summary={localSummary} />
        ) : (
          <p className="text-[11px] text-red-500">本机数据解析失败</p>
        )}
      </div>

      <div className="space-y-1 text-[11px] text-[var(--text-secondary)]">
        <p>
          云端版本 <span className="font-semibold text-[var(--text-primary)]">r{cloudRevision}</span>
          {' · '}更新于 {formatSyncTime(cloud.status?.updatedAt)}
          {' · '}更新设备：{updatedByThisDevice}
        </p>
        <p>
          上次同步 {formatSyncTime(cloud.meta?.lastSyncedAt)}
          {' · '}上次检查 {formatSyncTime(cloud.lastCheckedAt)}
          {' · '}状态：{cloud.meta?.dirty ? '有未同步修改' : '已同步'}
        </p>
      </div>

      {pushResult && (
        <div
          className={`rounded-lg border px-3 py-2 text-[11px] leading-relaxed ${
            pushResult.ok
              ? 'border-[var(--border)] bg-[var(--card)] text-[var(--text-secondary)]'
              : 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400'
          }`}
        >
          <span className="font-semibold">上次同步结果：</span>
          {pushResult.message} · {formatSyncTime(pushResult.at)}
        </div>
      )}

      <div>
        <button
          type="button"
          onClick={() => { void handleCompare(); }}
          disabled={comparing || cloud.isSyncing}
          className="ui-btn ui-btn-secondary w-full"
        >
          {comparing ? '正在对比云端内容...' : '对比云端内容'}
        </button>
        {compareError && <p className="mt-2 text-[11px] text-red-500">{compareError}</p>}
      </div>

      {comparison && (
        <div className="space-y-3 rounded-lg border border-[var(--border)] bg-[var(--card)] p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0 text-[11px] text-[var(--text-secondary)]">
              <p>
                云端 <span className="font-semibold text-[var(--text-primary)]">r{comparison.revision}</span>
                {' · '}更新于 {formatSyncTime(comparison.updatedAt)}
                {comparison.cloudSummary ? ` · ${formatBytes(comparison.cloudSummary.sizeBytes)}` : ''}
              </p>
              <p className="mt-0.5">对比时间 {formatSyncTime(comparison.at)}</p>
            </div>
            <span
              className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                diffCount > 0
                  ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                  : 'bg-[var(--background-alt)] text-[var(--text-secondary)]'
              }`}
            >
              {diffCount > 0 ? `${diffCount} 项不同` : '完全一致'}
            </span>
          </div>

          {comparison.cloudSummary ? (
            <div>
              <p className="mb-1.5 text-[11px] font-medium text-[var(--text-primary)]">云端快照</p>
              <SummaryGrid summary={comparison.cloudSummary} />
            </div>
          ) : (
            <p className="text-[11px] text-amber-600 dark:text-amber-400">云端暂无可用数据</p>
          )}

          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-medium text-[var(--text-primary)]">逐项对比</p>
            {diffCount > 0 && (
              <button
                type="button"
                onClick={() => setShowOnlyDiff((value) => !value)}
                className="text-[11px] font-medium text-[var(--primary)]"
              >
                {showOnlyDiff ? '显示全部字段' : '只看不同项'}
              </button>
            )}
          </div>

          {visibleFields.length === 0 ? (
            <p className="text-[11px] text-[var(--text-secondary)]">本机与云端内容完全一致。</p>
          ) : (
            <div className="space-y-1.5">
              {visibleFields.map((field) => (
                <div key={field.key} className="rounded-lg border border-[var(--border)] bg-[var(--background-alt)] px-2.5 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-medium text-[var(--text-primary)]">{field.label}</p>
                    <span
                      className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-medium ${
                        field.status === 'same'
                          ? 'bg-[var(--card)] text-[var(--text-secondary)]'
                          : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {field.status === 'same' ? '一致' : '不同'}
                    </span>
                  </div>
                  <div className="mt-1 space-y-0.5 text-[10px] leading-relaxed">
                    <p className="text-[var(--text-secondary)]">
                      <span className="font-medium text-[var(--text-primary)]">本机：</span>{field.localValue}
                    </p>
                    <p className="text-[var(--text-secondary)]">
                      <span className="font-medium text-[var(--text-primary)]">云端：</span>{field.cloudValue}
                    </p>
                    {field.hint && (
                      <p className="text-amber-600 dark:text-amber-400">{field.hint}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default SyncDiagnostics;
