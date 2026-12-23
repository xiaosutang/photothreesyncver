import { Space } from '../../types';

export const SPACE_ACCENTS = [
    '#B86B4B',
    '#B75D69',
    '#6B7A8F',
    '#B08A3E',
    '#5F7A61',
    '#8A817C',
] as const;

export const DEFAULT_SPACES: Space[] = [
    {
        id: 'space-favorites',
        name: '收藏',
        description: '值得反复看的瞬间',
        accent: '#B86B4B',
        isSystem: true,
        createdAt: '2026-01-01T00:00:00.000Z',
    },
    {
        id: 'space-cp',
        name: 'CP',
        description: '喜欢的搭档与互动',
        accent: '#B75D69',
        isSystem: true,
        createdAt: '2026-01-01T00:00:00.000Z',
    },
    {
        id: 'space-leads',
        name: '男女主',
        description: '主角的高光与关系',
        accent: '#6B7A8F',
        isSystem: true,
        createdAt: '2026-01-01T00:00:00.000Z',
    },
    {
        id: 'space-scenes',
        name: '名场面',
        description: '一眼认出的经典画面',
        accent: '#B08A3E',
        isSystem: true,
        createdAt: '2026-01-01T00:00:00.000Z',
    },
    {
        id: 'space-plot',
        name: '剧情关键点',
        description: '推动故事的时刻',
        accent: '#5F7A61',
        isSystem: true,
        createdAt: '2026-01-01T00:00:00.000Z',
    },
    {
        id: 'space-other',
        name: '其他',
        description: '还没想好归类的',
        accent: '#8A817C',
        isSystem: true,
        createdAt: '2026-01-01T00:00:00.000Z',
    },
];

const SYSTEM_MONOGRAMS: Record<string, string> = {
    'space-favorites': '藏',
    'space-cp': 'CP',
    'space-leads': '主',
    'space-scenes': '名',
    'space-plot': '剧',
    'space-other': '其',
};

export const getSpaceAccent = (space: Space, index = 0): string => {
    const safeIndex = index >= 0 ? index : 0;
    return space.accent || SPACE_ACCENTS[safeIndex % SPACE_ACCENTS.length];
};

export const getSpaceMonogram = (space: Space): string => {
    const system = SYSTEM_MONOGRAMS[space.id];
    if (system) return system;
    const first = Array.from(space.name.trim())[0];
    return first ? first.toUpperCase() : '空';
};

export const mergeDefaultSpaces = (spaces: Space[]): Space[] => {
    const merged = [...spaces];
    DEFAULT_SPACES.forEach(defaultSpace => {
        if (!merged.some(space => space.id === defaultSpace.id)) {
            merged.push(defaultSpace);
        }
    });
    return merged;
};
