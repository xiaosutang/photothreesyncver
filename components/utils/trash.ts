import { TrashEntry } from '../../types';

export const TRASH_RETENTION_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;
export const TRASH_RETENTION_MS = TRASH_RETENTION_DAYS * DAY_MS;

export const createTrashId = (): string =>
    `trash-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

export const getTrashExpiresAt = (entry: TrashEntry): number => {
    const deletedAt = new Date(entry.deletedAt).getTime();
    return Number.isNaN(deletedAt) ? Number.POSITIVE_INFINITY : deletedAt + TRASH_RETENTION_MS;
};

export const getTrashRemainingDays = (entry: TrashEntry, now = Date.now()): number => {
    const expiresAt = getTrashExpiresAt(entry);
    if (!Number.isFinite(expiresAt)) return TRASH_RETENTION_DAYS;
    return Math.max(0, Math.ceil((expiresAt - now) / DAY_MS));
};

export const isTrashExpired = (entry: TrashEntry, now = Date.now()): boolean => {
    const expiresAt = getTrashExpiresAt(entry);
    return Number.isFinite(expiresAt) && expiresAt <= now;
};

export const purgeExpiredTrash = (
    trash: TrashEntry[],
    now = Date.now()
): { trash: TrashEntry[]; removed: number } => {
    if (!Array.isArray(trash)) return { trash: [], removed: 0 };
    const next = trash.filter(entry => !isTrashExpired(entry, now));
    return next.length === trash.length
        ? { trash, removed: 0 }
        : { trash: next, removed: trash.length - next.length };
};
