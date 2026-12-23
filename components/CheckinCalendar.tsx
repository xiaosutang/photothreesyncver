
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
            days.push(<div key={`empty-${i}`} className="w-8 h-8"></div>);
        }
        for (let day = 1; day <= daysInMonth; day++) {
            const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            const isCheckedIn = checkInSet.has(dateStr);
            const dayOfWeek = new Date(year, month, day).getDay();
            const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

            days.push(
                <div key={day} className={`w-8 h-8 flex items-center justify-center text-xs font-medium rounded-full ${isWeekend ? 'text-orange-500' : 'text-[var(--text-primary)]'}`}>
                    {isCheckedIn ? '✅' : day}
                </div>
            );
        }
        return days;
    };

    return (
        <div className="mt-4 pt-4 border-t border-[var(--border)]">
            <div className="flex justify-between items-center mb-3">
                <button onClick={handlePrevMonth} className="p-1 rounded-full hover:bg-[var(--background-alt)]">
                    <ChevronIcon className="w-5 h-5 text-[var(--text-secondary)] transform rotate-90" />
                </button>
                <h4 className="font-semibold text-sm">{year}年 {monthName}</h4>
                <button onClick={handleNextMonth} className="p-1 rounded-full hover:bg-[var(--background-alt)]">
                    <ChevronIcon className="w-5 h-5 text-[var(--text-secondary)] transform -rotate-90" />
                </button>
            </div>
            <div className="grid grid-cols-7 gap-y-1 text-center text-xs text-[var(--text-secondary)] mb-2">
                {['日', '一', '二', '三', '四', '五', '六'].map(day => <div key={day}>{day}</div>)}
            </div>
            <div className="grid grid-cols-7 gap-y-1">
                {renderDays()}
            </div>
            <div className="mt-4 flex justify-around text-center text-sm">
                <div>
                    <p className="font-bold text-[var(--primary)]">{total}</p>
                    <p className="text-xs text-[var(--text-secondary)]">累计签到</p>
                </div>
                <div>
                    <p className="font-bold text-orange-500">{consecutive}</p>
                    <p className="text-xs text-[var(--text-secondary)]">连续签到</p>
                </div>
            </div>
        </div>
    );
};

export default CheckinCalendar;
