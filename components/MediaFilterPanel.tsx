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

const typeOptions: Array<{ label: string; value: MediaFilterType }> = [
    { label: '全部', value: 'all' },
    { label: '图片', value: 'image' },
    { label: '视频', value: 'video' },
];

const MediaFilterPanel: React.FC<MediaFilterPanelProps> = ({ images, value, onChange, albumOptions }) => {
    const dateKeys = useMemo(() => getAvailableDateKeys(images), [images]);
    const hasDates = dateKeys.length > 0;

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
                if (next.dateEnd && date > next.dateEnd) {
                    next.dateEnd = undefined;
                }
            } else {
                next.dateEnd = date;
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

    const calendarMode = value.dateMode === 'single' ? 'single' : 'range';

    return (
        <div className="ui-card space-y-3 p-3.5 sm:p-4">
            <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">筛选</h3>
                <button type="button" onClick={reset} className="text-xs font-medium text-[var(--primary)] hover:underline">重置</button>
            </div>

            <div className="flex flex-wrap gap-2">
                {typeOptions.map(option => (
                    <button
                        key={option.value}
                        type="button"
                        onClick={() => setType(option.value)}
                        className={`ui-chip ${value.type === option.value ? 'ui-chip-active' : ''}`}
                    >
                        {option.label}
                    </button>
                ))}
            </div>

            {albumOptions && albumOptions.length > 0 && (
                <div className="space-y-1.5 border-t border-[var(--border)] pt-3">
                    <label htmlFor="media-filter-album" className="ui-label !mb-0">所属相册</label>
                    <select
                        id="media-filter-album"
                        value={value.albumId || ''}
                        onChange={(e) => onChange({ ...value, albumId: e.target.value || undefined })}
                        className="ui-input"
                    >
                        <option value="">全部相册</option>
                        {albumOptions.map(album => (
                            <option key={album.id} value={album.id}>{album.name}</option>
                        ))}
                    </select>
                </div>
            )}

            {displayTags.length > 0 && (
                <div className="space-y-1.5 border-t border-[var(--border)] pt-3">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">
                            标签筛选{selectedTags.length > 0 ? `（已选 ${selectedTags.length}，需同时包含）` : ''}
                        </span>
                        {selectedTags.length > 0 && (
                            <button type="button" onClick={clearTags} className="text-[11px] font-medium text-[var(--primary)] hover:underline">
                                清除
                            </button>
                        )}
                    </div>
                    <div className="flex max-h-24 flex-wrap gap-1.5 overflow-y-auto pr-1">
                        {displayTags.map(tag => {
                            const isSelected = selectedTagKeys.has(tag.toLowerCase());
                            return (
                                <button
                                    key={tag}
                                    type="button"
                                    onClick={() => toggleTag(tag)}
                                    className={`ui-chip !px-2.5 !py-1 !text-[11px] ${isSelected ? 'ui-chip-active' : ''}`}
                                >
                                    #{tag}{isSelected ? ' ✓' : ''}
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}

            <div className="space-y-2 border-t border-[var(--border)] pt-3">
                <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[var(--text-secondary)]">日期</span>
                    <div className="ui-segment">
                        <button
                            type="button"
                            onClick={() => setDateMode('range')}
                            className={`ui-segment-btn ${value.dateMode === 'range' || !value.dateMode ? 'ui-segment-btn-active' : ''}`}
                        >
                            范围
                        </button>
                        <button
                            type="button"
                            onClick={() => setDateMode('single')}
                            className={`ui-segment-btn ${value.dateMode === 'single' ? 'ui-segment-btn-active' : ''}`}
                        >
                            单日
                        </button>
                    </div>
                </div>

                {hasDates ? (
                    <>
                        {value.dateMode === 'range' ? (
                            <div className="flex gap-2">
                                <button
                                    type="button"
                                    onClick={() => { setEditingField('start'); setShowCalendar(true); }}
                                    className={`ui-btn ui-btn-sm flex-1 ${value.dateStart ? 'ui-btn-primary' : 'ui-btn-secondary'}`}
                                >
                                    {value.dateStart || '开始日期'}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => { setEditingField('end'); setShowCalendar(true); }}
                                    className={`ui-btn ui-btn-sm flex-1 ${value.dateEnd ? 'ui-btn-primary' : 'ui-btn-secondary'}`}
                                >
                                    {value.dateEnd || '结束日期'}
                                </button>
                            </div>
                        ) : (
                            <button
                                type="button"
                                onClick={() => setShowCalendar(true)}
                                className={`ui-btn ui-btn-sm w-full ${value.dateSingle ? 'ui-btn-primary' : 'ui-btn-secondary'}`}
                            >
                                {value.dateSingle || '选择日期'}
                            </button>
                        )}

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
                                        type="button"
                                        onClick={() => setShowCalendar(false)}
                                        className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                                    >
                                        收起日历
                                    </button>
                                </div>
                            </div>
                        )}

                        {!showCalendar && (value.dateStart || value.dateEnd || value.dateSingle) && (
                            <div className="text-center text-[11px] text-[var(--text-secondary)]">
                                {value.dateMode === 'single'
                                    ? `筛选: ${value.dateSingle}`
                                    : `范围: ${value.dateStart || '...'} ~ ${value.dateEnd || '...'}`}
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
