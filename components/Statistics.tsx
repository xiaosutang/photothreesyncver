import React, { useMemo, useState } from 'react';
import { Image, LevelingData } from '../types';
import Header from './Header';
import { calculateLevel } from './utils/leveling';
import { InfoIcon } from './icons/InfoIcon';
import CheckinCalendar from './CheckinCalendar';
import { ChevronIcon } from './icons/ChevronIcon';
import { getTodayLocalKey, toLocalDateKey } from './utils/date';

interface StatisticsProps {
    allImages: Image[];
    levelingData: LevelingData;
    onCheckIn: () => void;
}

const formatHistoryTimestamp = (isoString: string) => {
    const date = new Date(isoString);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1);
    const day = String(date.getDate());
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `${year}-${month}-${day} ${hours}:${minutes}`;
};

const Statistics: React.FC<StatisticsProps> = ({ allImages, levelingData, onCheckIn }) => {
    const [showRules, setShowRules] = useState(false);
    const [isHistoryExpanded, setIsHistoryExpanded] = useState(false);

    const hasCheckedInToday = (levelingData.checkInHistory || []).includes(getTodayLocalKey());

    const { level, progress, xpForNext, isMaxLevel } = calculateLevel(levelingData.totalXp);
    const progressPercentage = Math.min((progress / xpForNext) * 100, 100);

    const monthlyStats = useMemo(() => {
        const stats: { [key: string]: number } = {};
        const now = new Date();
        for (let i = 11; i >= 0; i--) {
            const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
            const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
            stats[key] = 0;
        }

        allImages.forEach(image => {
            const date = new Date(image.dateAdded);
            const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
            if (stats[key] !== undefined) {
                stats[key]++;
            }
        });

        return Object.entries(stats).map(([month, count]) => ({
            month: month.slice(5) + '月',
            count,
        }));
    }, [allImages]);

    const maxCount = Math.max(1, ...monthlyStats.map(s => s.count));

    const usageStats = useMemo(() => {
        if (allImages.length === 0) return { totalDays: 0, consecutiveDays: 0 };

        const uniqueDays = new Set<string>(allImages.map(img => toLocalDateKey(img.dateAdded)));
        let streak = 0;

        const cursor = new Date();
        if (!uniqueDays.has(toLocalDateKey(cursor))) {
            cursor.setDate(cursor.getDate() - 1);
        }

        while (uniqueDays.has(toLocalDateKey(cursor))) {
            streak++;
            cursor.setDate(cursor.getDate() - 1);
        }

        return {
            totalDays: uniqueDays.size,
            consecutiveDays: streak
        };
    }, [allImages]);

    return (
        <>
            <Header title="统计" />
            <div className="mx-auto w-full max-w-[1280px] px-4 pb-28 pt-4 sm:px-6 lg:px-8">
                <div className="mb-4 px-1">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.32em] text-[var(--text-secondary)]">Statistics</p>
                    <p className="mt-1 text-xs text-[var(--text-secondary)]">记录使用节奏、签到与经验值</p>
                </div>

                <div className="grid gap-4 lg:grid-cols-3">
                    <div className="space-y-4 lg:col-span-2">
                        <div className="ui-card p-4 sm:p-5">
                            <div className="mb-4 flex items-center justify-between">
                                <h3 className="text-sm font-semibold text-[var(--text-primary)]">我的成就</h3>
                                <button type="button" onClick={() => setShowRules(!showRules)} className={`ui-icon-btn ${showRules ? 'ui-icon-btn-active' : ''}`} aria-label="经验值规则">
                                    <InfoIcon className="h-5 w-5" />
                                </button>
                            </div>

                            {showRules && (
                                <div className="mb-4 space-y-1 rounded-xl bg-[var(--background-alt)] p-3 text-xs leading-relaxed text-[var(--text-secondary)] animate-fade-in">
                                    <p className="font-semibold text-[var(--text-primary)]">经验值规则（每日上限 50 点）</p>
                                    <p>· 每日首次打开 APP：+10 XP</p>
                                    <p>· 每日签到：+5 XP</p>
                                    <p>· 每上传一张图片：+2 XP</p>
                                    <p>· 等级越高，升级所需经验越多。</p>
                                    <p className="pt-1 text-[11px] opacity-80">旧版本签到记录按 UTC 保存，升级后个别日期可能显示偏移。</p>
                                </div>
                            )}

                            <div className="flex items-center gap-4">
                                <div className="relative shrink-0">
                                    <div className="flex h-16 w-16 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--background-alt)] text-2xl font-semibold text-[var(--primary)]">
                                        {level}
                                    </div>
                                    <span className="absolute -right-1 -top-1 rounded-full border border-[var(--border)] bg-[var(--card)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--primary)] shadow-sm">LV</span>
                                </div>
                                <div className="min-w-0 flex-1">
                                    <div className="mb-1.5 flex items-center justify-between text-xs text-[var(--text-secondary)]">
                                        <span>总经验 {levelingData.totalXp}</span>
                                        <span>{isMaxLevel ? '已满级' : `下一级 ${progress}/${xpForNext}`}</span>
                                    </div>
                                    <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--background-alt)]">
                                        <div className="h-2 rounded-full bg-[var(--primary)] transition-all duration-500" style={{ width: `${progressPercentage}%` }} />
                                    </div>
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={onCheckIn}
                                disabled={hasCheckedInToday}
                                className="ui-btn ui-btn-primary ui-btn-sm mt-4 w-full"
                            >
                                {hasCheckedInToday ? '今日已签到' : '每日签到 (+5 XP)'}
                            </button>

                            <CheckinCalendar checkInHistory={levelingData.checkInHistory || []} />
                        </div>

                        <div className="ui-card p-4 sm:p-5">
                            <h3 className="mb-4 text-sm font-semibold text-[var(--text-primary)]">每月图片数量</h3>
                            {allImages.length > 0 ? (
                                <div className="flex h-56 items-end justify-between gap-1.5 sm:gap-3">
                                    {monthlyStats.map(({ month, count }) => (
                                        <div key={month} className="flex min-w-0 flex-1 flex-col items-center">
                                            <div className="mb-1 text-[11px] font-semibold text-[var(--text-secondary)]">{count}</div>
                                            <div className="flex h-full w-full items-end rounded-md bg-[var(--background-alt)]">
                                                <div
                                                    className="w-full rounded-md bg-[var(--primary)] transition-all duration-500"
                                                    style={{ height: `${(count / maxCount) * 100}%`, minHeight: count > 0 ? '4px' : '0px' }}
                                                />
                                            </div>
                                            <div className="mt-2 text-[10px] text-[var(--text-secondary)]">{month}</div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="py-14 text-center text-sm text-[var(--text-secondary)]">
                                    还没有足够的数据生成统计图表。
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-3">
                            <div className="ui-card px-3 py-4 text-center">
                                <p className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">{usageStats.totalDays}</p>
                                <p className="mt-1 text-[11px] text-[var(--text-secondary)]">累计使用天数</p>
                            </div>
                            <div className="ui-card px-3 py-4 text-center">
                                <p className="text-2xl font-semibold tracking-tight text-[var(--primary)]">{usageStats.consecutiveDays}</p>
                                <p className="mt-1 text-[11px] text-[var(--text-secondary)]">连续使用天数</p>
                            </div>
                        </div>

                        <div className="ui-card p-4 sm:p-5">
                            <button
                                type="button"
                                onClick={() => setIsHistoryExpanded(!isHistoryExpanded)}
                                className="flex w-full items-center justify-between gap-3"
                                aria-expanded={isHistoryExpanded}
                            >
                                <h3 className="text-sm font-semibold text-[var(--text-primary)]">经验值记录</h3>
                                <ChevronIcon className={`h-5 w-5 text-[var(--text-secondary)] transition-transform duration-300 ${isHistoryExpanded ? 'rotate-180' : ''}`} />
                            </button>
                            {isHistoryExpanded && (
                                <div className="custom-scrollbar mt-4 max-h-72 space-y-1.5 overflow-y-auto pr-1 animate-fade-in">
                                    {(levelingData.xpHistory && levelingData.xpHistory.length > 0) ? (
                                        levelingData.xpHistory.map((entry, index) => (
                                            <div key={index} className="flex items-center justify-between gap-2 rounded-lg bg-[var(--background-alt)] px-3 py-2 text-xs">
                                                <span className="min-w-0 truncate text-[var(--text-secondary)]">
                                                    {`${formatHistoryTimestamp(entry.timestamp)} · ${entry.reason}`}
                                                </span>
                                                <span className="shrink-0 font-semibold text-[var(--primary)]">+{entry.amount} XP</span>
                                            </div>
                                        ))
                                    ) : (
                                        <p className="py-8 text-center text-sm text-[var(--text-secondary)]">还没有任何经验记录。</p>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
};

export default Statistics;
