import { Album, Image } from '../../types';
import { resolveMediaType } from './media';
import { toLocalDateKey } from './date';

export type MediaFilterType = 'all' | 'image' | 'video';

export interface MediaFilterState {
    type: MediaFilterType;
    dateMode?: 'range' | 'single';
    dateStart?: string;
    dateEnd?: string;
    dateSingle?: string;
    /** Optional source album filter; applied by pages that know the album context. */
    albumId?: string;
    /** Selected tags; a media item must contain all of them (AND). */
    selectedTags?: string[];
    /** @deprecated Use selectedTags. Kept for reading old state/backups. */
    selectedTag?: string;
}

export const defaultMediaFilter: MediaFilterState = {
    type: 'all',
    selectedTags: [],
};

export const getSelectedTags = (filter: MediaFilterState): string[] => {
    const raw = filter.selectedTags && filter.selectedTags.length > 0
        ? filter.selectedTags
        : (filter.selectedTag ? [filter.selectedTag] : []);

    const seen = new Set<string>();
    const result: string[] = [];

    raw.forEach(tag => {
        const trimmed = tag.trim();
        if (!trimmed) return;
        const key = trimmed.toLowerCase();
        if (seen.has(key)) return;
        seen.add(key);
        result.push(trimmed);
    });

    return result;
};

export const toDateKey = (value: string) => toLocalDateKey(value);

export const getAvailableDateKeys = (images: Image[]): string[] => {
    return Array.from(new Set(images.map(img => toDateKey(img.dateAdded)))).sort((a, b) => a.localeCompare(b));
};

export const applyMediaFilters = (images: Image[], filter: MediaFilterState): Image[] => {
    const start = filter.dateStart;
    const end = filter.dateEnd;
    const single = filter.dateSingle;
    const selectedTags = getSelectedTags(filter);

    return images.filter(image => {
        const mediaType = resolveMediaType(image);
        if (filter.type !== 'all' && mediaType !== filter.type) {
            return false;
        }

        const imageDate = toDateKey(image.dateAdded);

        if (filter.dateMode === 'single') {
            if (single && imageDate !== single) return false;
        } else {
            if (start && imageDate < start) return false;
            if (end && imageDate > end) return false;
        }

        if (selectedTags.length > 0) {
            const imageTags = new Set(
                (image.tags || []).map(tag => tag.trim().toLowerCase()).filter(Boolean)
            );
            if (!selectedTags.every(tag => imageTags.has(tag.toLowerCase()))) {
                return false;
            }
        }

        return true;
    });
};

export const albumMatchesMediaFilter = (album: Album, filter: MediaFilterState): boolean => {
    if (album.images.length === 0) return true;
    return applyMediaFilters(album.images, filter).length > 0;
};
