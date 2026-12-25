import type { Album, Folder, GridSize, Image, LevelingData, Space, TrashEntry, UserProfile, XpHistoryEntry } from '../../types';
import { resolveMediaType } from './media';

export const isRecord = (value: unknown): value is Record<string, any> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

const toText = (value: unknown, fallback = ''): string =>
    typeof value === 'string' ? value : fallback;

const toOptionalText = (value: unknown): string | undefined => {
    if (typeof value !== 'string') return undefined;
    const trimmed = value.trim();
    return trimmed ? value : undefined;
};

const toFiniteNumber = (value: unknown, fallback = 0): number =>
    typeof value === 'number' && Number.isFinite(value) ? value : fallback;

const toIsoString = (value: unknown): string => {
    if (typeof value === 'string') {
        const date = new Date(value);
        if (!Number.isNaN(date.getTime())) return value;
    }
    return new Date().toISOString();
};

const toGridSize = (value: unknown): GridSize | undefined =>
    value === 2 || value === 3 || value === 4 || value === 5 ? value : undefined;

const createId = (prefix: string, index: number): string =>
    `${prefix}-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 8)}`;

export const normalizeImage = (input: unknown, index: number): Image | null => {
    if (!isRecord(input)) return null;
    const url = toText(input.url).trim();
    if (!url) return null;

    const tags = Array.isArray(input.tags)
        ? input.tags
            .filter((tag): tag is string => typeof tag === 'string')
            .map((tag) => tag.trim())
            .filter(Boolean)
        : [];

    const spaceIds = Array.isArray(input.spaceIds)
        ? Array.from(new Set(
            input.spaceIds
                .filter((id): id is string => typeof id === 'string')
                .map((id) => id.trim())
                .filter(Boolean)
        )).sort()
        : [];

    return {
        id: toText(input.id).trim() || createId('image', index),
        url,
        title: toText(input.title),
        description: toText(input.description),
        dateAdded: toIsoString(input.dateAdded),
        mediaType: resolveMediaType({
            url,
            mediaType: input.mediaType === 'video' || input.mediaType === 'image' ? input.mediaType : undefined,
        }),
        tags,
        ...(spaceIds.length > 0 ? { spaceIds } : {}),
    };
};

export const normalizeAlbum = (input: unknown, index: number): Album | null => {
    if (!isRecord(input)) return null;

    const images = Array.isArray(input.images)
        ? input.images
            .map((image, imageIndex) => normalizeImage(image, imageIndex))
            .filter((image): image is Image => image !== null)
        : [];

    const rawViewSettings = isRecord(input.viewSettings) ? input.viewSettings : null;
    const gridSize = toGridSize(rawViewSettings?.gridSize);
    const viewSettings = rawViewSettings
        ? {
            mode: rawViewSettings.mode === 'timeline' ? 'timeline' as const : 'grid' as const,
            gridSize: gridSize ?? 3,
        }
        : undefined;

    return {
        id: toText(input.id).trim() || createId('album', index),
        name: toText(input.name, '未命名相册'),
        description: toText(input.description),
        images,
        createdAt: toIsoString(input.createdAt),
        coverUrl: toOptionalText(input.coverUrl),
        folderId: toOptionalText(input.folderId),
        viewSettings,
    };
};

export const normalizeAlbums = (input: unknown): Album[] => {
    if (!Array.isArray(input)) return [];
    return input
        .map((album, index) => normalizeAlbum(album, index))
        .filter((album): album is Album => album !== null);
};

export const normalizeFolder = (input: unknown, index: number): Folder | null => {
    if (!isRecord(input)) return null;
    return {
        id: toText(input.id).trim() || createId('folder', index),
        name: toText(input.name, '未命名文件夹'),
        description: toText(input.description),
        coverUrl: toOptionalText(input.coverUrl),
        createdAt: toIsoString(input.createdAt),
    };
};

export const normalizeFolders = (input: unknown): Folder[] => {
    if (!Array.isArray(input)) return [];
    return input
        .map((folder, index) => normalizeFolder(folder, index))
        .filter((folder): folder is Folder => folder !== null);
};

export const normalizeSpace = (input: unknown, index: number): Space | null => {
    if (!isRecord(input)) return null;
    return {
        id: toText(input.id).trim() || createId('space', index),
        name: toText(input.name, '未命名空间'),
        description: toText(input.description),
        coverUrl: toOptionalText(input.coverUrl),
        accent: toOptionalText(input.accent),
        isSystem: input.isSystem === true,
        createdAt: toIsoString(input.createdAt),
    };
};

export const normalizeSpaces = (input: unknown): Space[] => {
    if (!Array.isArray(input)) return [];
    return input
        .map((space, index) => normalizeSpace(space, index))
        .filter((space): space is Space => space !== null);
};

export const normalizeTrashEntry = (input: unknown, index: number): TrashEntry | null => {
    if (!isRecord(input)) return null;
    if (input.type !== 'album' && input.type !== 'image') return null;

    const id = toText(input.id).trim() || createId('trash', index);
    const deletedAt = toIsoString(input.deletedAt);

    if (input.type === 'album') {
        const album = normalizeAlbum(input.album, index);
        if (!album) return null;
        return { id, type: 'album', deletedAt, album };
    }

    const image = normalizeImage(input.image, index);
    if (!image) return null;

    return {
        id,
        type: 'image',
        deletedAt,
        albumId: toText(input.albumId).trim(),
        albumName: toText(input.albumName).trim() || '未知相册',
        image,
    };
};

export const normalizeTrash = (input: unknown): TrashEntry[] => {
    if (!Array.isArray(input)) return [];
    return input
        .map((entry, index) => normalizeTrashEntry(entry, index))
        .filter((entry): entry is TrashEntry => entry !== null);
};

export const normalizeProfile = (input: unknown, fallback: UserProfile): UserProfile => {
    if (!isRecord(input)) return fallback;
    return {
        name: toText(input.name, fallback.name),
        signature: toText(input.signature, fallback.signature),
        avatarUrl: toText(input.avatarUrl, fallback.avatarUrl),
        id: toText(input.id, fallback.id),
    };
};

const normalizeXpHistory = (input: unknown): XpHistoryEntry[] => {
    if (!Array.isArray(input)) return [];
    return input
        .filter(isRecord)
        .map((entry) => ({
            timestamp: toIsoString(entry.timestamp),
            reason: toText(entry.reason, '经验'),
            amount: Math.max(0, Math.floor(toFiniteNumber(entry.amount))),
        }));
};

export const normalizeLeveling = (input: unknown, fallback: LevelingData): LevelingData => {
    if (!isRecord(input)) return fallback;

    const legacyDate = typeof input.lastCheckInDate === 'string' ? input.lastCheckInDate : null;
    const rawHistory = Array.isArray(input.checkInHistory)
        ? input.checkInHistory.filter((date): date is string => typeof date === 'string')
        : legacyDate
            ? [legacyDate]
            : fallback.checkInHistory;

    return {
        totalXp: Math.max(0, toFiniteNumber(input.totalXp, fallback.totalXp)),
        checkInHistory: Array.from(new Set(rawHistory)).sort(),
        lastLoginDate: typeof input.lastLoginDate === 'string' ? input.lastLoginDate : fallback.lastLoginDate,
        dailyXpGained: Math.max(0, toFiniteNumber(input.dailyXpGained, fallback.dailyXpGained)),
        xpHistory: Array.isArray(input.xpHistory) ? normalizeXpHistory(input.xpHistory) : fallback.xpHistory,
    };
};
