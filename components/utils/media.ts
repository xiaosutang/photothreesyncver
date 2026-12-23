import { Image } from '../../types';

export type MediaType = 'image' | 'video';

const VIDEO_EXTENSIONS = ['mp4', 'webm', 'mov', 'm4v', 'ogg', 'ogv', 'm3u8', 'avi', 'mkv', 'flv'];

const stripQueryAndHash = (url: string) => url.split('#')[0].split('?')[0].toLowerCase();

export const getMediaTypeFromUrl = (url: string): MediaType => {
    const cleanUrl = stripQueryAndHash(url);
    const extension = cleanUrl.split('.').pop() || '';
    return VIDEO_EXTENSIONS.includes(extension) ? 'video' : 'image';
};

export const resolveMediaType = (item: Pick<Image, 'url' | 'mediaType'>): MediaType => {
    return item.mediaType || getMediaTypeFromUrl(item.url);
};

export const normalizeMediaItem = (item: Image): Image => ({
    ...item,
    mediaType: resolveMediaType(item),
});

export const normalizeMediaItems = (items: Image[]): Image[] => items.map(normalizeMediaItem);

export const isVideoUrl = (url?: string) => !!url && getMediaTypeFromUrl(url) === 'video';