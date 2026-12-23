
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

    const { level, progress, xpForNext } = calculateLevel(levelingData.totalXp);
    const progressPercentage = Math.min((progress / xpForNext) * 100, 100);

    const monthlyStats = useMemo(() => {
        const stats: { [key: string]: number } = {};
        const now = new Date();
        // Initialize last 12 months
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
            <div className="p-4 space-y-4 pb-24">
                 <div className="bg-[var(--card)] p-4 sm:p-6 rounded-xl shadow-sm">
                    <div className="flex justify-between items-center mb-4">
                        <h3 className="font-semibold">我的成就</h3>
                        <button onClick={() => setShowRules(!showRules)} className="p-1 rounded-full hover:bg-[var(--background-alt)]">
                            <InfoIcon className="w-5 h-5 text-[var(--text-secondary)]"/>
                        </button>
                    </div>

                    {showRules && (
                        <div className="bg-[var(--background-alt)] p-3 rounded-lg text-xs text-[var(--text-secondary)] mb-4 space-y-1 animate-fade-in">
                            <p><strong>经验值规则 (每日上限50点):</strong></p>
                            <p>• 每日首次打开APP: <strong>+10 XP</strong></p>
                            <p>• 每日签到: <strong>+5 XP</strong></p>
                            <p>• 每上传一张图片: <strong>+2 XP</strong></p>
                            <p>• 等级越高，升级所需经验越多。</p>
                            <p className="pt-1 text-[11px] opacity-80">旧版本签到记录按 UTC 保存，升级后个别日期可能显示偏移。</p>
                        </div>
                    )}
                    
                    <div className="flex items-center space-x-4">
                        <div className="flex-shrink-0 relative">
                            <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[var(--primary)] to-blue-400 flex items-center justify-center text-white font-bold text-2xl shadow-lg shadow-blue-500/20">
                                {level}
                            </div>
                            <span className="absolute -top-1 -right-1 text-xs bg-white text-[var(--primary)] font-semibold px-1.5 py-0.5 rounded-full shadow">LV</span>
                        </div>
                        <div className="flex-1">
                            <div className="flex justify-between items-center text-xs text-[var(--text-secondary)] mb-1">
                                <span>总经验: {levelingData.totalXp}</span>
                                <span>下一级: {progress}/{xpForNext}</span>
                            </div>
                            <div className="w-full bg-[var(--background-alt)] rounded-full h-2.5 overflow-hidden">
                                <div className="bg-[var(--primary)] h-2.5 rounded-full transition-all duration-500" style={{width: `${progressPercentage}%`}}></div>
                            </div>
                        </div>
                    </div>
                    <button 
                        onClick={onCheckIn}
                        disabled={hasCheckedInToday}
                        className="w-full mt-4 py-3 text-center font-semibold rounded-lg transition-colors disabled:opacity-60 disabled:cursor-not-allowed bg-[var(--primary)] text-white shadow-md hover:opacity-90"
                    >
                       {hasCheckedInToday ? '今日已签到' : '每日签到 (+5 XP)'}
                    </button>
                    
                    <CheckinCalendar checkInHistory={levelingData.checkInHistory || []} />
                 </div>

                <div className="bg-[var(--card)] p-4 sm:p-6 rounded-xl shadow-sm">
                    <button 
                        onClick={() => setIsHistoryExpanded(!isHistoryExpanded)}
                        className="w-full flex justify-between items-center"
                        aria-expanded={isHistoryExpanded}
                    >
                        <h3 className="font-semibold">经验值记录</h3>
                        <ChevronIcon className={`w-5 h-5 text-[var(--text-secondary)] transition-transform duration-300 ${isHistoryExpanded ? 'rotate-180' : ''}`} />
                    </button>
                    {isHistoryExpanded && (
                        <div className="mt-4 max-h-60 overflow-y-auto space-y-2 pr-2 custom-scrollbar animate-fade-in">
                            {(levelingData.xpHistory && levelingData.xpHistory.length > 0) ? (
                                levelingData.xpHistory.map((entry, index) => (
                                    <div key={index} className="flex justify-between items-center text-sm p-2 rounded-md bg-[var(--background-alt)]">
                                        <span className="text-[var(--text-secondary)] text-xs">
                                            {`(${formatHistoryTimestamp(entry.timestamp)} ${entry.reason})`}
                                        </span>
                                        <span className="font-semibold text-green-500 whitespace-nowrap">+{entry.amount} XP</span>
                                    </div>
                                ))
                            ) : (
                                <p className="text-center text-sm text-[var(--text-secondary)] py-8">还没有任何经验记录。</p>
                            )}
                        </div>
                    )}
                </div>

                <div className="bg-[var(--card)] p-4 sm:p-6 rounded-xl shadow-sm">
                    <h3 className="font-semibold mb-4">每月图片数量</h3>
                    {allImages.length > 0 ? (
                        <div className="flex justify-between items-end h-64 space-x-2 sm:space-x-4">
                            {monthlyStats.map(({ month, count }) => (
                                <div key={month} className="flex flex-col items-center flex-1">
                                    <div className="text-sm font-bold text-[var(--text-primary)] mb-1">{count}</div>
                                    <div className="w-full bg-[var(--background-alt)] rounded-md h-full flex items-end">
                                        <div
                                            className="w-full bg-[var(--primary)] rounded-md transition-all duration-500"
                                            style={{ height: `${(count / maxCount) * 100}%` }}
                                        ></div>
                                    </div>
                                    <div className="text-xs text-[var(--text-secondary)] mt-2">{month}</div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="text-center py-16 text-[var(--text-secondary)]">
                            <p>还没有足够的数据生成统计图表。</p>
                        </div>
                    )}
                </div>
                
                 <div className="grid grid-cols-2 gap-4">
                    <div className="bg-[var(--card)] p-4 rounded-xl shadow-sm text-center">
                        <p className="text-3xl font-bold text-[var(--primary)]">{usageStats.totalDays}</p>
                        <p className="text-xs text-[var(--text-secondary)] mt-1">累计使用天数</p>
                    </div>
                    <div className="bg-[var(--card)] p-4 rounded-xl shadow-sm text-center">
                        <p className="text-3xl font-bold text-orange-500">{usageStats.consecutiveDays}</p>
                        <p className="text-xs text-[var(--text-secondary)] mt-1">连续使用天数</p>
                    </div>
                </div>
            </div>
        </>
    );
};

export default Statistics;