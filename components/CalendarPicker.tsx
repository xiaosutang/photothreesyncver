import React, { useState, useCallback, useRef, useEffect, useMemo } from 'react';
import { ChevronIcon } from './icons/ChevronIcon';
import { toLocalDateKey } from './utils/date';

interface CalendarPickerProps {
    dateStart?: string;
    dateEnd?: string;
    dateSingle?: string;
    mode: 'single' | 'range';
    editing?: 'start' | 'end';
    onSelect: (date: string) => void;
    onEditingChange?: (editing: 'start' | 'end') => void;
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

        for (let i = 0; i < firstDayOfMonth; i++) {
            days.push(<div key={`empty-${i}`} className="h-9 w-9 sm:h-10 sm:w-10" />);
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
                    type="button"
                    onClick={() => handleDateClick(day)}
                    className={`flex h-9 w-9 items-center justify-center text-sm font-medium transition-colors sm:h-10 sm:w-10 ${bgClass} ${textClass} ${roundedClass} ${isAvail && !selected ? 'ring-1 ring-app-primary-30' : ''}`}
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

    const hasDisplayDate = displayDate !== '选择日期' && displayDate !== '选择开始日期' && displayDate !== '选择结束日期';

    return (
        <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-3 shadow-[var(--shadow-sm)] sm:p-4">
            <div className="mb-3 flex items-center justify-between">
                <button type="button" onClick={handlePrevMonth} className="ui-icon-btn !h-8 !w-8" aria-label="上个月">
                    <ChevronIcon className="h-4 w-4 rotate-90 text-[var(--text-secondary)]" />
                </button>
                <h4 className="text-sm font-semibold text-[var(--text-primary)]">{year}年 {monthName}</h4>
                <button type="button" onClick={handleNextMonth} className="ui-icon-btn !h-8 !w-8" aria-label="下个月">
                    <ChevronIcon className="h-4 w-4 -rotate-90 text-[var(--text-secondary)]" />
                </button>
            </div>

            <div className="mb-3">
                {showInput ? (
                    <div className="flex gap-1.5">
                        <input
                            ref={inputRef}
                            type="text"
                            value={inputValue}
                            onChange={e => setInputValue(e.target.value)}
                            onKeyDown={handleInputKeyDown}
                            placeholder="YYYY-MM-DD"
                            className="ui-input !py-1.5 !text-xs"
                        />
                        <button type="button" onClick={handleInputSubmit} className="ui-btn ui-btn-primary ui-btn-sm">确定</button>
                        <button type="button" onClick={() => { setShowInput(false); setInputValue(''); }} className="ui-btn ui-btn-ghost ui-btn-sm">取消</button>
                    </div>
                ) : (
                    <button
                        type="button"
                        onClick={() => {
                            setInputValue(hasDisplayDate ? displayDate : '');
                            setShowInput(true);
                        }}
                        className="w-full rounded-xl border border-dashed border-[var(--border)] px-3 py-1.5 text-xs text-[var(--text-secondary)] transition-colors hover:border-[var(--primary)] hover:text-[var(--primary)]"
                    >
                        {hasDisplayDate ? `${displayDate}（点击手动输入）` : '点击手动输入日期'}
                    </button>
                )}
            </div>

            <div className="mb-1 grid grid-cols-7 gap-y-1">
                {['日', '一', '二', '三', '四', '五', '六'].map(day => (
                    <div key={day} className="flex h-6 w-9 items-center justify-center text-[11px] font-medium text-[var(--text-secondary)] sm:w-10">
                        {day}
                    </div>
                ))}
            </div>

            <div className="grid grid-cols-7 gap-y-1">
                {renderDays()}
            </div>

            {mode === 'range' && (
                <div className="mt-3 flex items-center justify-center gap-3 text-xs text-[var(--text-secondary)]">
                    <button
                        type="button"
                        onClick={() => onEditingChange?.('start')}
                        className={`rounded-lg px-2 py-1 ${editing === 'start' ? 'bg-app-primary-10 font-semibold text-[var(--primary)]' : ''}`}
                    >
                        {dateStart ? `开始: ${dateStart}` : '开始日期'}
                    </button>
                    <span>→</span>
                    <button
                        type="button"
                        onClick={() => onEditingChange?.('end')}
                        className={`rounded-lg px-2 py-1 ${editing === 'end' ? 'bg-app-primary-10 font-semibold text-[var(--primary)]' : ''}`}
                    >
                        {dateEnd ? `结束: ${dateEnd}` : '结束日期'}
                    </button>
                </div>
            )}

            {availableDates.length > 0 && (
                <p className="mt-2 text-center text-[10px] text-[var(--text-secondary)]">
                    有数据的日期会以圆环高亮显示
                </p>
            )}
        </div>
    );
};

export default CalendarPicker;
