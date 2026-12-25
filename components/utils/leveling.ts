
import type { LevelingData, XpHistoryEntry } from '../../types';

const EMPTY_LEVELING: LevelingData = {
    totalXp: 0,
    checkInHistory: [],
    lastLoginDate: null,
    dailyXpGained: 0,
    xpHistory: [],
};

const sanitizeLeveling = (input: LevelingData | null | undefined): LevelingData => {
    if (!input || typeof input !== 'object') return { ...EMPTY_LEVELING };
    const totalXp = typeof input.totalXp === 'number' && Number.isFinite(input.totalXp) ? Math.max(0, input.totalXp) : 0;
    const checkInHistory = Array.isArray(input.checkInHistory)
        ? Array.from(new Set(input.checkInHistory.filter((date): date is string => typeof date === 'string'))).sort()
        : [];
    const xpHistory = Array.isArray(input.xpHistory)
        ? input.xpHistory.filter((entry): entry is XpHistoryEntry =>
            !!entry && typeof entry === 'object' && typeof entry.timestamp === 'string' && typeof entry.reason === 'string' && typeof entry.amount === 'number')
        : [];
    const dailyXpGained = typeof input.dailyXpGained === 'number' && Number.isFinite(input.dailyXpGained)
        ? Math.max(0, input.dailyXpGained)
        : 0;
    return {
        totalXp,
        checkInHistory,
        lastLoginDate: typeof input.lastLoginDate === 'string' ? input.lastLoginDate : null,
        dailyXpGained,
        xpHistory,
    };
};

export const mergeLeveling = (
    left: LevelingData | null | undefined,
    right: LevelingData | null | undefined
): LevelingData => {
    const a = sanitizeLeveling(left);
    const b = sanitizeLeveling(right);
    const lastLoginDate = a.lastLoginDate && b.lastLoginDate
        ? (a.lastLoginDate >= b.lastLoginDate ? a.lastLoginDate : b.lastLoginDate)
        : (a.lastLoginDate ?? b.lastLoginDate ?? null);
    const dailyXpGained = lastLoginDate === null
        ? 0
        : a.lastLoginDate === lastLoginDate && b.lastLoginDate === lastLoginDate
            ? Math.max(a.dailyXpGained, b.dailyXpGained)
            : a.lastLoginDate === lastLoginDate
                ? a.dailyXpGained
                : b.dailyXpGained;

    const xpMap = new Map<string, XpHistoryEntry>();
    [...a.xpHistory, ...b.xpHistory].forEach((entry) => {
        const key = `${entry.timestamp}|${entry.reason}|${entry.amount}`;
        if (!xpMap.has(key)) xpMap.set(key, entry);
    });
    const xpHistory = Array.from(xpMap.values()).sort((x, y) => {
        const xTime = new Date(x.timestamp).getTime();
        const yTime = new Date(y.timestamp).getTime();
        return (Number.isFinite(yTime) ? yTime : 0) - (Number.isFinite(xTime) ? xTime : 0);
    });

    return {
        totalXp: Math.max(a.totalXp, b.totalXp),
        checkInHistory: Array.from(new Set([...a.checkInHistory, ...b.checkInHistory])).sort(),
        lastLoginDate,
        dailyXpGained,
        xpHistory,
    };
};

export const calculateLevel = (totalXp: number): {
    level: number;
    progress: number;
    xpForNext: number;
    totalXpForNext: number;
    isMaxLevel: boolean;
} => {
    if (totalXp < 0) totalXp = 0;

    let level = 1;
    let xpForNextLevel = 10; // XP needed to get from Lv 1 to Lv 2
    let totalXpForCurrentLevel = 0;

    while (totalXp >= totalXpForCurrentLevel + xpForNextLevel) {
        totalXpForCurrentLevel += xpForNextLevel;
        level++;
        xpForNextLevel += 5; // The amount of XP for the *next* level increases by 5
        if (level >= 50) {
             return {
                level: 50,
                progress: Math.min(totalXp - totalXpForCurrentLevel, xpForNextLevel),
                xpForNext: xpForNextLevel,
                totalXpForNext: totalXpForCurrentLevel + xpForNextLevel,
                isMaxLevel: true,
            };
        }
    }

    const progress = totalXp - totalXpForCurrentLevel;

    return {
        level,
        progress,
        xpForNext: xpForNextLevel,
        totalXpForNext: totalXpForCurrentLevel + xpForNextLevel,
        isMaxLevel: false,
    };
};
