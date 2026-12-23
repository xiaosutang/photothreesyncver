import React, { useState, useMemo } from 'react';
import { calculateCheckinStreaks } from './utils/streaks';
import { ChevronIcon } from './icons/ChevronIcon';

interface CheckinCalendarProps {
    checkInHistory: string[];
}

const CheckinCalendar: React.FC<CheckinCalendarProps> = ({ checkInHistory }) => {
    const [currentDate, setCurrentDate] = useState(() => {
        const now = new Date();
        return new Date(now.getFullYear(), now.getMonth(), 1);
    });
    const checkInSet = useMemo(() => new Set(checkInHistory), [checkInHistory]);

    const { total, consecutive } = useMemo(() => calculateCheckinStreaks(checkInHistory), [checkInHistory]);

    const handlePrevMonth = () => {
        setCurrentDate(prev => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
    };

    const handleNextMonth = () => {
        setCurrentDate(prev => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
    };

    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const monthName = currentDate.toLocaleString('zh-CN', { month: 'long' });

    const firstDayOfMonth = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const renderDays = () => {
        const days = [];
        for (let i = 0; i < firstDayOfMonth; i++) {
            days.push(<div key={`empty-${i}`} className="h-8 w-8" />);
        }
        for (let day = 1; day <= daysInMonth; day++) {
            const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            const isCheckedIn = checkInSet.has(dateStr);

            days.push(
                <div
                    key={day}
                    className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-medium transition-colors ${
                        isCheckedIn
                            ? 'bg-[var(--primary)] text-white'
                            : 'text-[var(--text-primary)]'
                    }`}
                >
                    {day}
                </div>
            );
        }
        return days;
    };

    return (
        <div className="mt-4 border-t border-[var(--border)] pt-4">
            <div className="mb-3 flex items-center justify-between">
                <button type="button" onClick={handlePrevMonth} className="ui-icon-btn !h-8 !w-8" aria-label="上个月">
                    <ChevronIcon className="h-4 w-4 rotate-90 text-[var(--text-secondary)]" />
                </button>
                <h4 className="text-sm font-semibold text-[var(--text-primary)]">{year}年 {monthName}</h4>
                <button type="button" onClick={handleNextMonth} className="ui-icon-btn !h-8 !w-8" aria-label="下个月">
                    <ChevronIcon className="h-4 w-4 -rotate-90 text-[var(--text-secondary)]" />
                </button>
            </div>
            <div className="mb-2 grid grid-cols-7 gap-y-1 text-center text-[11px] text-[var(--text-secondary)]">
                {['日', '一', '二', '三', '四', '五', '六'].map(day => <div key={day}>{day}</div>)}
            </div>
            <div className="grid grid-cols-7 gap-y-1">
                {renderDays()}
            </div>
            <div className="mt-4 flex justify-around text-center">
                <div>
                    <p className="text-base font-semibold text-[var(--primary)]">{total}</p>
                    <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">累计签到</p>
                </div>
                <div>
                    <p className="text-base font-semibold text-[var(--text-primary)]">{consecutive}</p>
                    <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">连续签到</p>
                </div>
            </div>
        </div>
    );
};

export default CheckinCalendar;
