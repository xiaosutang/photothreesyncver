import React, { useMemo, useState } from 'react';
import { Image } from '../types';
import { defaultMediaFilter, getAvailableDateKeys, getSelectedTags, MediaFilterState, MediaFilterType } from './utils/mediaFilter';
import CalendarPicker from './CalendarPicker';

interface MediaFilterPanelProps {
    images: Image[];
    value: MediaFilterState;
    onChange: (next: MediaFilterState) => void;
    albumOptions?: Array<{ id: string; name: string }>;
}

const chipClass = (active: boolean) =>
    `px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
        active
            ? 'bg-[var(--primary)] text-white border-transparent'
            : 'bg-[var(--background-alt)] text-[var(--text-secondary)] border-[var(--border)]'
    }`;

const chipSmallClass = (active: boolean) =>
    `px-2 py-1 rounded-md text-[11px] font-medium border transition-colors ${
        active
            ? 'bg-app-primary-10 text-[var(--primary)] border-app-primary-30'
            : 'bg-[var(--background-alt)] text-[var(--text-secondary)] border-[var(--border)]'
    }`;

const typeOptions: Array<{ label: string; value: MediaFilterType }> = [
    { label: '全部', value: 'all' },
    { label: '图片', value: 'image' },
    { label: '视频', value: 'video' },
];

const MediaFilterPanel: React.FC<MediaFilterPanelProps> = ({ images, value, onChange, albumOptions }) => {
    const dateKeys = useMemo(() => getAvailableDateKeys(images), [images]);
    const hasDates = dateKeys.length > 0;

    // Collect all available tags in current list of images
    const availableTags = useMemo(() => {
        const tagsSet = new Set<string>();
        images.forEach(img => {
            if (img.tags && Array.isArray(img.tags)) {
                img.tags.forEach(tag => {
                    const trimmed = tag.trim();
                    if (trimmed) tagsSet.add(trimmed);
                });
            }
        });
        return Array.from(tagsSet);
    }, [images]);

    const [showCalendar, setShowCalendar] = useState(false);
    const [editingField, setEditingField] = useState<'start' | 'end'>('start');

    const selectedTags = useMemo(() => getSelectedTags(value), [value]);
    const selectedTagKeys = useMemo(
        () => new Set(selectedTags.map(tag => tag.toLowerCase())),
        [selectedTags]
    );
    const displayTags = useMemo(() => {
        const merged = [...availableTags];
        selectedTags.forEach(tag => {
            if (!merged.some(item => item.toLowerCase() === tag.toLowerCase())) {
                merged.push(tag);
            }
        });
        return merged;
    }, [availableTags, selectedTags]);

    const setType = (type: MediaFilterType) => onChange({ ...value, type });

    const toggleTag = (tag: string) => {
        const key = tag.toLowerCase();
        const nextTags = selectedTagKeys.has(key)
            ? selectedTags.filter(item => item.toLowerCase() !== key)
            : [...selectedTags, tag];
        onChange({ ...value, selectedTags: nextTags, selectedTag: undefined });
    };

    const clearTags = () => onChange({ ...value, selectedTags: [], selectedTag: undefined });

    const reset = () => onChange(defaultMediaFilter);

    const setDateMode = (mode: 'range' | 'single') => {
        onChange({ ...value, dateMode: mode, dateStart: undefined, dateEnd: undefined, dateSingle: undefined });
    };

    const handleCalendarSelect = (date: string) => {
        if (value.dateMode === 'single') {
            onChange({ ...value, dateSingle: date });
        } else {
            const next = { ...value };
            if (editingField === 'start') {
                next.dateStart = date;
                // If end is before start, also clear end
                if (next.dateEnd && date > next.dateEnd) {
                    next.dateEnd = undefined;
                }
            } else {
                next.dateEnd = date;
                // If start is after end, swap
                if (next.dateStart && date < next.dateStart) {
                    next.dateEnd = next.dateStart;
                    next.dateStart = date;
                }
            }
            onChange(next);
        }
    };

    const handleEditingChange = (editing: 'start' | 'end') => {
        setEditingField(editing);
    };

    // Determine calendar mode
    const calendarMode = value.dateMode === 'single' ? 'single' : 'range';

    return (
        <div className="bg-[var(--card)] border border-[var(--border)] rounded-xl p-3 sm:p-4 space-y-3">
            <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">筛选</h3>
                <button onClick={reset} className="text-xs text-[var(--primary)] hover:underline">重置</button>
            </div>

            {/* Type filters */}
            <div className="flex flex-wrap gap-2">
                {typeOptions.map(option => (
                    <button
                        key={option.value}
                        onClick={() => setType(option.value)}
                        className={chipClass(value.type === option.value)}
                    >
                        {option.label}
                    </button>
                ))}
            </div>

            {/* Album filter (only shown by pages that provide album options) */}
            {albumOptions && albumOptions.length > 0 && (
                <div className="space-y-1.5 border-t border-[var(--border)] pt-2.5">
                    <label htmlFor="media-filter-album" className="block text-xs font-medium text-[var(--text-secondary)]">
                        所属相册
                    </label>
                    <select
                        id="media-filter-album"
                        value={value.albumId || ''}
                        onChange={(e) => onChange({ ...value, albumId: e.target.value || undefined })}
                        className="w-full rounded-lg border border-[var(--border)] bg-[var(--background-alt)] px-3 py-2 text-xs text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                    >
                        <option value="">全部相册</option>
                        {albumOptions.map(album => (
                            <option key={album.id} value={album.id}>{album.name}</option>
                        ))}
                    </select>
                </div>
            )}

            {/* Tags filter */}
            {displayTags.length > 0 && (
                <div className="space-y-1.5 border-t border-[var(--border)] pt-2.5">
                    <div className="flex items-center justify-between">
                        <span className="text-xs text-[var(--text-secondary)] font-medium">
                            标签筛选{selectedTags.length > 0 ? `（已选 ${selectedTags.length}，需同时包含）` : ''}
                        </span>
                        {selectedTags.length > 0 && (
                            <button onClick={clearTags} className="text-[11px] text-[var(--primary)] hover:underline">
                                清除
                            </button>
                        )}
                    </div>
                    <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto pr-1">
                        {displayTags.map(tag => {
                            const isSelected = selectedTagKeys.has(tag.toLowerCase());
                            return (
                                <button
                                    key={tag}
                                    onClick={() => toggleTag(tag)}
                                    className={`px-2.5 py-1 rounded-md text-xs transition-colors border ${
                                        isSelected
                                            ? 'bg-[var(--primary)] text-white border-transparent'
                                            : 'bg-[var(--background-alt)] text-[var(--text-secondary)] border-[var(--border)] hover:border-app-primary-50'
                                    }`}
                                >
                                    #{tag}{isSelected ? ' ✓' : ''}
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Date filter */}
            <div className="space-y-2">
                <div className="flex items-center justify-between">
                    <span className="text-xs text-[var(--text-secondary)] font-medium">日期</span>
                    <div className="flex gap-1">
                        <button
                            onClick={() => setDateMode('range')}
                            className={chipSmallClass(value.dateMode === 'range' || !value.dateMode)}
                        >
                            范围
                        </button>
                        <button
                            onClick={() => setDateMode('single')}
                            className={chipSmallClass(value.dateMode === 'single')}
                        >
                            单日
                        </button>
                    </div>
                </div>

                {hasDates ? (
                    <>
                        {/* Quick date buttons */}
                        {value.dateMode === 'range' ? (
                            <div className="flex gap-2">
                                <button
                                    onClick={() => { setEditingField('start'); setShowCalendar(true); }}
                                    className={`flex-1 px-3 py-2 text-xs border rounded-lg transition-colors ${
                                        value.dateStart
                                            ? 'border-[var(--primary)] text-[var(--primary)] bg-app-primary-5'
                                            : 'border-dashed border-[var(--border)] text-[var(--text-secondary)] hover:border-[var(--primary)]'
                                    }`}
                                >
                                    {value.dateStart || '开始日期'}
                                </button>
                                <button
                                    onClick={() => { setEditingField('end'); setShowCalendar(true); }}
                                    className={`flex-1 px-3 py-2 text-xs border rounded-lg transition-colors ${
                                        value.dateEnd
                                            ? 'border-[var(--primary)] text-[var(--primary)] bg-app-primary-5'
                                            : 'border-dashed border-[var(--border)] text-[var(--text-secondary)] hover:border-[var(--primary)]'
                                    }`}
                                >
                                    {value.dateEnd || '结束日期'}
                                </button>
                            </div>
                        ) : (
                            <button
                                onClick={() => setShowCalendar(true)}
                                className={`w-full px-3 py-2 text-xs border rounded-lg transition-colors ${
                                    value.dateSingle
                                        ? 'border-[var(--primary)] text-[var(--primary)] bg-app-primary-5'
                                        : 'border-dashed border-[var(--border)] text-[var(--text-secondary)] hover:border-[var(--primary)]'
                                }`}
                            >
                                {value.dateSingle || '选择日期'}
                            </button>
                        )}

                        {/* Calendar */}
                        {showCalendar && (
                            <div className="relative z-10">
                                <CalendarPicker
                                    dateStart={value.dateStart}
                                    dateEnd={value.dateEnd}
                                    dateSingle={value.dateSingle}
                                    mode={calendarMode}
                                    editing={editingField}
                                    onSelect={handleCalendarSelect}
                                    onEditingChange={handleEditingChange}
                                    availableDates={dateKeys}
                                />
                                <div className="mt-2 text-center">
                                    <button
                                        onClick={() => setShowCalendar(false)}
                                        className="text-xs text-[var(--text-secondary)] hover:text-[var(--primary)]"
                                    >
                                        收起日历
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* Show selected dates summary */}
                        {!showCalendar && (value.dateStart || value.dateEnd || value.dateSingle) && (
                            <div className="text-[11px] text-[var(--text-secondary)] text-center">
                                {value.dateMode === 'single'
                                    ? `筛选: ${value.dateSingle}`
                                    : `范围: ${value.dateStart || '...'} ~ ${value.dateEnd || '...'}`
                                }
                            </div>
                        )}
                    </>
                ) : (
                    <p className="text-xs text-[var(--text-secondary)]">暂无可筛选日期</p>
                )}
            </div>
        </div>
    );
};

export default MediaFilterPanel;