import React, { useState, useCallback, useRef, useEffect, useMemo } from 'react';
import { ChevronIcon } from './icons/ChevronIcon';
import { toLocalDateKey } from './utils/date';

interface CalendarPickerProps {
    /** Currently selected date (YYYY-MM-DD) for single mode, or start for range mode */
    dateStart?: string;
    /** End date for range mode */
    dateEnd?: string;
    /** Single date for single mode */
    dateSingle?: string;
    /** Mode: 'single' for one date, 'range' for start-end */
    mode: 'single' | 'range';
    /** Which field is being edited in range mode */
    editing?: 'start' | 'end';
    /** Called when a date is selected */
    onSelect: (date: string) => void;
    /** Called when editing field changes (range mode) */
    onEditingChange?: (editing: 'start' | 'end') => void;
    /** Available dates to highlight */
    availableDates?: string[];
}

const CalendarPicker: React.FC<CalendarPickerProps> = ({
    dateStart,
    dateEnd,
    dateSingle,
    mode,
    editing = 'start',
    onSelect,
    onEditingChange,
    availableDates = [],
}) => {
    const availableSet = useMemo(() => new Set(availableDates), [availableDates]);

    const [currentMonth, setCurrentMonth] = useState(() => {
        const base = dateSingle || dateStart || toLocalDateKey(new Date());
        const [yearValue, monthValue] = base.slice(0, 7).split('-').map(Number);
        return Number.isFinite(yearValue) && Number.isFinite(monthValue)
            ? new Date(yearValue, monthValue - 1, 1)
            : new Date();
    });

    const [inputValue, setInputValue] = useState('');
    const [showInput, setShowInput] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (showInput && inputRef.current) {
            inputRef.current.focus();
        }
    }, [showInput]);

    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();

    const handlePrevMonth = useCallback(() => {
        setCurrentMonth(prev => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
    }, []);

    const handleNextMonth = useCallback(() => {
        setCurrentMonth(prev => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
    }, []);

    const firstDayOfMonth = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const isSelected = (dateStr: string): boolean => {
        if (mode === 'single') {
            return dateStr === dateSingle;
        }
        return dateStr === dateStart || dateStr === dateEnd;
    };

    const isInRange = (dateStr: string): boolean => {
        if (mode !== 'range' || !dateStart || !dateEnd) return false;
        return dateStr > dateStart && dateStr < dateEnd;
    };

    const isRangeStart = (dateStr: string): boolean => {
        if (mode !== 'range') return false;
        return dateStr === dateStart;
    };

    const isRangeEnd = (dateStr: string): boolean => {
        if (mode !== 'range') return false;
        return dateStr === dateEnd;
    };

    const handleDateClick = (day: number) => {
        const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        if (mode === 'single') {
            onSelect(dateStr);
        } else {
            onSelect(dateStr);
            if (editing === 'start' && onEditingChange) {
                onEditingChange('end');
            }
        }
    };

    const handleInputSubmit = () => {
        const trimmed = inputValue.trim();
        if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
            const d = new Date(trimmed + 'T00:00:00');
            if (!isNaN(d.getTime())) {
                onSelect(trimmed);
                setShowInput(false);
                setInputValue('');
                return;
            }
        }
        // Try to parse common formats
        const match = trimmed.match(/^(\d{4})[年/\-.](\d{1,2})[月/\-.]?(\d{1,2})?[日]?$/);
        if (match) {
            const y = match[1];
            const m = String(Number(match[2])).padStart(2, '0');
            const d = match[3] ? String(Number(match[3])).padStart(2, '0') : '01';
            const formatted = `${y}-${m}-${d}`;
            const date = new Date(formatted + 'T00:00:00');
            if (!isNaN(date.getTime())) {
                onSelect(formatted);
                setShowInput(false);
                setInputValue('');
                return;
            }
        }
        alert('请输入有效日期，格式如: 2026-04-15');
    };

    const handleInputKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') {
            handleInputSubmit();
        }
        if (e.key === 'Escape') {
            setShowInput(false);
            setInputValue('');
        }
    };

    const monthName = currentMonth.toLocaleString('zh-CN', { month: 'long' });

    const renderDays = () => {
        const days: React.ReactNode[] = [];

        // Empty cells before first day
        for (let i = 0; i < firstDayOfMonth; i++) {
            days.push(<div key={`empty-${i}`} className="w-9 h-9 sm:w-10 sm:h-10" />);
        }

        for (let day = 1; day <= daysInMonth; day++) {
            const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            const isAvail = availableSet.has(dateStr);
            const selected = isSelected(dateStr);
            const inRange = isInRange(dateStr);
            const rangeStart = isRangeStart(dateStr);
            const rangeEnd = isRangeEnd(dateStr);

            let bgClass = 'hover:bg-[var(--background-alt)]';
            let textClass = 'text-[var(--text-primary)]';
            let roundedClass = 'rounded-full';

            if (selected) {
                bgClass = 'bg-[var(--primary)]';
                textClass = 'text-white';
            } else if (inRange) {
                bgClass = 'bg-app-primary-15';
                roundedClass = 'rounded-none';
            }

            if (rangeStart && mode === 'range') {
                roundedClass = 'rounded-l-full';
                bgClass = 'bg-[var(--primary)]';
                textClass = 'text-white';
            }
            if (rangeEnd && mode === 'range') {
                roundedClass = 'rounded-r-full';
                bgClass = 'bg-[var(--primary)]';
                textClass = 'text-white';
            }
            if (rangeStart && rangeEnd) {
                roundedClass = 'rounded-full';
            }

            days.push(
                <button
                    key={day}
                    onClick={() => handleDateClick(day)}
                    className={`w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center text-sm font-medium transition-colors ${bgClass} ${textClass} ${roundedClass} ${isAvail && !selected ? 'ring-1 ring-app-primary-30' : ''}`}
                    title={dateStr}
                >
                    {day}
                </button>
            );
        }
        return days;
    };

    const displayDate = mode === 'single'
        ? (dateSingle || '选择日期')
        : (editing === 'start'
            ? (dateStart || '选择开始日期')
            : (dateEnd || '选择结束日期'));

    return (
        <div className="bg-[var(--card)] border border-[var(--border)] rounded-xl p-3 sm:p-4 shadow-lg">
            {/* Header with month navigation */}
            <div className="flex items-center justify-between mb-3">
                <button
                    onClick={handlePrevMonth}
                    className="p-1 rounded-full hover:bg-[var(--background-alt)] transition-colors"
                >
                    <ChevronIcon className="w-5 h-5 text-[var(--text-secondary)] transform rotate-90" />
                </button>
                <h4 className="font-semibold text-sm text-[var(--text-primary)]">
                    {year}年 {monthName}
                </h4>
                <button
                    onClick={handleNextMonth}
                    className="p-1 rounded-full hover:bg-[var(--background-alt)] transition-colors"
                >
                    <ChevronIcon className="w-5 h-5 text-[var(--text-secondary)] transform -rotate-90" />
                </button>
            </div>

            {/* Input area */}
            <div className="mb-3">
                {showInput ? (
                    <div className="flex gap-1">
                        <input
                            ref={inputRef}
                            type="text"
                            value={inputValue}
                            onChange={e => setInputValue(e.target.value)}
                            onKeyDown={handleInputKeyDown}
                            placeholder="YYYY-MM-DD"
                            className="flex-1 px-2 py-1 text-xs border border-[var(--border)] rounded bg-[var(--background)] text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
                        />
                        <button
                            onClick={handleInputSubmit}
                            className="px-2 py-1 text-xs bg-[var(--primary)] text-white rounded hover:opacity-90"
                        >
                            确定
                        </button>
                        <button
                            onClick={() => { setShowInput(false); setInputValue(''); }}
                            className="px-2 py-1 text-xs text-[var(--text-secondary)] hover:bg-[var(--background-alt)] rounded"
                        >
                            取消
                        </button>
                    </div>
                ) : (
                    <button
                        onClick={() => {
                            setInputValue(displayDate !== '选择日期' && displayDate !== '选择开始日期' && displayDate !== '选择结束日期' ? displayDate : '');
                            setShowInput(true);
                        }}
                        className="w-full px-3 py-1.5 text-xs border border-dashed border-[var(--border)] rounded-lg text-[var(--text-secondary)] hover:border-[var(--primary)] hover:text-[var(--primary)] transition-colors"
                    >
                        {displayDate !== '选择日期' && displayDate !== '选择开始日期' && displayDate !== '选择结束日期'
                            ? `📅 ${displayDate} (点击手动输入)`
                            : '📅 点击手动输入日期'}
                    </button>
                )}
            </div>

            {/* Day headers */}
            <div className="grid grid-cols-7 gap-y-1 mb-1">
                {['日', '一', '二', '三', '四', '五', '六'].map(day => (
                    <div key={day} className="w-9 h-6 sm:w-10 sm:h-6 flex items-center justify-center text-xs text-[var(--text-secondary)] font-medium">
                        {day}
                    </div>
                ))}
            </div>

            {/* Date grid */}
            <div className="grid grid-cols-7 gap-y-1">
                {renderDays()}
            </div>

            {/* Legend for range mode */}
            {mode === 'range' && (
                <div className="mt-3 flex items-center justify-center gap-3 text-xs text-[var(--text-secondary)]">
                    <button
                        onClick={() => onEditingChange?.('start')}
                        className={`px-2 py-1 rounded ${editing === 'start' ? 'bg-app-primary-10 text-[var(--primary)] font-semibold' : ''}`}
                    >
                        {dateStart ? `开始: ${dateStart}` : '开始日期'}
                    </button>
                    <span>→</span>
                    <button
                        onClick={() => onEditingChange?.('end')}
                        className={`px-2 py-1 rounded ${editing === 'end' ? 'bg-app-primary-10 text-[var(--primary)] font-semibold' : ''}`}
                    >
                        {dateEnd ? `结束: ${dateEnd}` : '结束日期'}
                    </button>
                </div>
            )}

            {/* Available dates hint */}
            {availableDates.length > 0 && (
                <p className="mt-2 text-[10px] text-[var(--text-secondary)] text-center">
                    有数据的日期会以圆点高亮显示
                </p>
            )}
        </div>
    );
};

export default CalendarPicker;
