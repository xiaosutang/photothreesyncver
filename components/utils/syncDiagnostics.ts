import type { AppBackupData } from '../../types';
import {
  DEFAULT_LEVELING,
  DEFAULT_PROFILE,
  parseBackupPayload,
  type ParsedBackup,
} from './backup';
import { calculateLevel } from './leveling';
import { normalizeLeveling } from './dataValidation';
import { resolveMediaType } from './media';

export interface SnapshotSummary {
  albums: number;
  images: number;
  videos: number;
  folders: number;
  spaces: number;
  trash: number;
  level: number;
  totalXp: number;
  checkInDays: number;
  xpHistoryCount: number;
  lastLoginDate: string | null;
  profileName: string;
  themeName: string;
  mode: string;
  sizeBytes: number;
}

export interface SnapshotFieldDiff {
  key: string;
  label: string;
  localValue: string;
  cloudValue: string;
  status: 'same' | 'different';
  hint?: string;
}

export interface PushResultInfo {
  ok: boolean;
  message: string;
  at: string;
  fromRevision?: number;
  toRevision?: number;
}

export interface CloudCompareResult {
  revision: number;
  updatedAt: string | null;
  updatedByDevice: string | null;
  hasData: boolean;
  at: string;
  localSummary: SnapshotSummary;
  cloudSummary: SnapshotSummary | null;
  fields: SnapshotFieldDiff[];
}

const byteSize = (value: unknown): number => {
  try {
    return new TextEncoder().encode(JSON.stringify(value)).length;
  } catch {
    try {
      return JSON.stringify(value).length;
    } catch {
      return 0;
    }
  }
};

export const formatBytes = (bytes: number): string => {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const countMedia = (data: ParsedBackup): { images: number; videos: number } => {
  let images = 0;
  let videos = 0;
  (data.albums ?? []).forEach((album) => {
    album.images.forEach((image) => {
      if (resolveMediaType(image) === 'video') videos += 1;
      else images += 1;
    });
  });
  return { images, videos };
};

const normalizeSnapshot = (snapshot: AppBackupData | null | undefined): ParsedBackup | null => {
  if (!snapshot) return null;
  const parsed = parseBackupPayload(snapshot);
  return parsed.ok ? parsed.data : null;
};

export const summarizeSnapshot = (snapshot: AppBackupData | null | undefined): SnapshotSummary | null => {
  if (!snapshot) return null;
  const data = normalizeSnapshot(snapshot);
  if (!data) return null;

  const { images, videos } = countMedia(data);
  const leveling = normalizeLeveling(data.levelingData, DEFAULT_LEVELING);
  const profile = data.profile ?? DEFAULT_PROFILE;
  const { level } = calculateLevel(leveling.totalXp);

  return {
    albums: data.albums.length,
    images,
    videos,
    folders: data.folders?.length ?? 0,
    spaces: data.spaces?.length ?? 0,
    trash: data.trash?.length ?? 0,
    level,
    totalXp: leveling.totalXp,
    checkInDays: leveling.checkInHistory?.length ?? 0,
    xpHistoryCount: leveling.xpHistory?.length ?? 0,
    lastLoginDate: leveling.lastLoginDate,
    profileName: profile.name,
    themeName: data.themeName ?? '默认',
    mode: data.mode === 'dark' ? '深色' : '浅色',
    sizeBytes: byteSize(snapshot),
  };
};

interface FieldSpec {
  key: string;
  label: string;
  value: (data: ParsedBackup) => unknown;
  format: (data: ParsedBackup) => string;
  hint?: (local: ParsedBackup, cloud: ParsedBackup) => string | undefined;
}

const compareNumbers = (local: number, cloud: number, localLabel: string, cloudLabel: string): string | undefined => {
  if (local === cloud) return undefined;
  return local > cloud ? localLabel : cloudLabel;
};

const FIELD_SPECS: FieldSpec[] = [
  {
    key: 'albums',
    label: '相册与媒体',
    value: (data) => data.albums,
    format: (data) => {
      const { images, videos } = countMedia(data);
      return `${data.albums.length} 个相册 · ${images} 图 · ${videos} 视频`;
    },
    hint: (local, cloud) => {
      const localTotal = countMedia(local).images + countMedia(local).videos;
      const cloudTotal = countMedia(cloud).images + countMedia(cloud).videos;
      return compareNumbers(localTotal, cloudTotal, '本机媒体更多', '云端媒体更多');
    },
  },
  {
    key: 'folders',
    label: '文件夹',
    value: (data) => data.folders ?? [],
    format: (data) => `${data.folders?.length ?? 0} 个`,
    hint: (local, cloud) => compareNumbers(local.folders?.length ?? 0, cloud.folders?.length ?? 0, '本机更多', '云端更多'),
  },
  {
    key: 'spaces',
    label: '空间',
    value: (data) => data.spaces ?? [],
    format: (data) => `${data.spaces?.length ?? 0} 个`,
    hint: (local, cloud) => compareNumbers(local.spaces?.length ?? 0, cloud.spaces?.length ?? 0, '本机更多', '云端更多'),
  },
  {
    key: 'trash',
    label: '回收站',
    value: (data) => data.trash ?? [],
    format: (data) => `${data.trash?.length ?? 0} 项`,
    hint: (local, cloud) => compareNumbers(local.trash?.length ?? 0, cloud.trash?.length ?? 0, '本机更多', '云端更多'),
  },
  {
    key: 'profile',
    label: '个人资料',
    value: (data) => data.profile ?? DEFAULT_PROFILE,
    format: (data) => (data.profile ?? DEFAULT_PROFILE).name,
  },
  {
    key: 'levelingData',
    label: '等级与经验',
    value: (data) => normalizeLeveling(data.levelingData, DEFAULT_LEVELING),
    format: (data) => {
      const leveling = normalizeLeveling(data.levelingData, DEFAULT_LEVELING);
      const { level } = calculateLevel(leveling.totalXp);
      return `Lv.${level} · ${leveling.totalXp} XP · 签到 ${leveling.checkInHistory?.length ?? 0} 天`;
    },
    hint: (local, cloud) => {
      const localLeveling = normalizeLeveling(local.levelingData, DEFAULT_LEVELING);
      const cloudLeveling = normalizeLeveling(cloud.levelingData, DEFAULT_LEVELING);
      if (localLeveling.totalXp !== cloudLeveling.totalXp) {
        return localLeveling.totalXp > cloudLeveling.totalXp ? '本机等级更高' : '云端等级更高';
      }
      return compareNumbers(
        localLeveling.checkInHistory?.length ?? 0,
        cloudLeveling.checkInHistory?.length ?? 0,
        '本机签到更多',
        '云端签到更多'
      );
    },
  },
  {
    key: 'themeName',
    label: '主题配色',
    value: (data) => data.themeName ?? '默认',
    format: (data) => data.themeName ?? '默认',
  },
  {
    key: 'mode',
    label: '深浅模式',
    value: (data) => data.mode ?? 'light',
    format: (data) => (data.mode === 'dark' ? '深色' : '浅色'),
  },
  {
    key: 'isDeluxe',
    label: '豪华 UI',
    value: (data) => data.isDeluxe ?? false,
    format: (data) => (data.isDeluxe ? '开启' : '关闭'),
  },
  {
    key: 'albumShape',
    label: '封面样式',
    value: (data) => data.albumShape ?? 'standard',
    format: (data) => (data.albumShape === 'square' ? '正方形' : '默认卡片'),
  },
  {
    key: 'spaceLayout',
    label: '空间布局',
    value: (data) => data.spaceLayout ?? 'float',
    format: (data) => (data.spaceLayout === 'grid' ? '网格' : '浮动'),
  },
  {
    key: 'customFont',
    label: '自定义字体',
    value: (data) => data.customFont ?? '',
    format: (data) => data.customFont || '默认',
  },
  {
    key: 'gridSize',
    label: '默认网格',
    value: (data) => data.gridSize ?? 3,
    format: (data) => `${data.gridSize ?? 3} 列`,
  },
  {
    key: 'introEnabled',
    label: '启动开屏',
    value: (data) => data.introEnabled ?? true,
    format: (data) => ((data.introEnabled ?? true) ? '开启' : '关闭'),
  },
  {
    key: 'introDuration',
    label: '开屏时长',
    value: (data) => data.introDuration ?? 5,
    format: (data) => `${data.introDuration ?? 5} 秒`,
  },
  {
    key: 'appreciateDuration',
    label: '欣赏时长',
    value: (data) => data.appreciateDuration ?? 30,
    format: (data) => {
      const seconds = data.appreciateDuration ?? 30;
      return seconds === 0 ? '不自动关闭' : `${seconds} 秒`;
    },
  },
  {
    key: 'appreciateCount',
    label: '欣赏照片数',
    value: (data) => data.appreciateCount ?? 48,
    format: (data) => `${data.appreciateCount ?? 48} 张`,
  },
  {
    key: 'appreciateShowTitle',
    label: '欣赏大字',
    value: (data) => data.appreciateShowTitle ?? true,
    format: (data) => ((data.appreciateShowTitle ?? true) ? '显示' : '隐藏'),
  },
  {
    key: 'backupIncludeWebdav',
    label: '备份含 WebDAV',
    value: (data) => data.backupIncludeWebdav ?? true,
    format: (data) => ((data.backupIncludeWebdav ?? true) ? '包含' : '不包含'),
  },
  {
    key: 'webdav',
    label: 'WebDAV 配置',
    value: (data) => data.webdav ?? null,
    format: (data) => {
      if (!data.webdav) return '未包含';
      const { url, user } = data.webdav;
      if (!url && !user) return '未设置';
      return `${url || '未填地址'}${user ? ` · ${user}` : ''}`;
    },
  },
];

export const compareSnapshots = (
  localSnapshot: AppBackupData,
  cloudSnapshot: AppBackupData | null | undefined
): SnapshotFieldDiff[] => {
  const localData = normalizeSnapshot(localSnapshot);
  if (!localData) return [];
  const cloudData = normalizeSnapshot(cloudSnapshot);

  return FIELD_SPECS.map((spec) => {
    const localValue = spec.format(localData);
    if (!cloudData) {
      return {
        key: spec.key,
        label: spec.label,
        localValue,
        cloudValue: '云端无数据',
        status: 'different' as const,
      };
    }
    const same = JSON.stringify(spec.value(localData)) === JSON.stringify(spec.value(cloudData));
    return {
      key: spec.key,
      label: spec.label,
      localValue,
      cloudValue: spec.format(cloudData),
      status: same ? 'same' as const : 'different' as const,
      ...(same ? {} : { hint: spec.hint?.(localData, cloudData) }),
    };
  });
};
