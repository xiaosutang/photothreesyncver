
export interface Image {
    id: string;
    url: string;
    title: string;
    description: string;
    dateAdded: string;
    mediaType?: 'image' | 'video';
    tags?: string[];
    spaceIds?: string[];
}

export interface Space {
    id: string;
    name: string;
    description: string;
    coverUrl?: string;
    accent?: string;
    isSystem?: boolean;
    createdAt: string;
}

export interface Folder {
    id: string;
    name: string;
    description: string;
    coverUrl?: string;
    createdAt: string;
}

export interface Album {
    id: string;
    name: string;
    description: string;
    images: Image[];
    createdAt: string;
    coverUrl?: string; // Optional custom cover image
    folderId?: string; // Optional: belongs to a folder
    viewSettings?: {
        mode: 'grid' | 'timeline';
        gridSize: GridSize;
    }
}

export interface TrashAlbumEntry {
    id: string;
    type: 'album';
    deletedAt: string;
    album: Album;
}

export interface TrashImageEntry {
    id: string;
    type: 'image';
    deletedAt: string;
    albumId: string;
    albumName: string;
    image: Image;
}

export type TrashEntry = TrashAlbumEntry | TrashImageEntry;

export interface UserProfile {
    name: string;
    signature: string;
    avatarUrl: string;
    id: string;
}

export enum Page {
    ALBUMS = 'albums',
    TIMELINE = 'timeline',
    STATISTICS = 'statistics',
    PROFILE = 'profile',
    SPACES = 'spaces',
    TRASH = 'trash',
}

export type ThemeMode = 'light' | 'dark';
export type GridSize = 2 | 3 | 4 | 5;
export type AlbumShape = 'standard' | 'square';

export interface ThemeColors {
    '--primary': string;
    '--background': string;
    '--background-alt': string;
    '--text-primary': string;
    '--text-secondary': string;
    '--border': string;
    '--card': string;
}

export interface Theme {
    name: string;
    light: ThemeColors;
    dark: ThemeColors;
}

export interface XpHistoryEntry {
    timestamp: string; // ISO string
    reason: string;
    amount: number;
}

export interface LevelingData {
    totalXp: number;
    checkInHistory: string[]; // YYYY-MM-DD array
    lastLoginDate: string | null; // YYYY-MM-DD
    dailyXpGained: number;
    xpHistory: XpHistoryEntry[];
}

export interface AppBackupData {
    version: number;
    exportedAt: string;
    albums: Album[];
    folders: Folder[];
    spaces?: Space[];
    profile: UserProfile;
    customFont: string;
    gridSize?: GridSize;
    levelingData: LevelingData;
    themeName: string;
    mode: ThemeMode;
    isDeluxe: boolean;
    albumShape: AlbumShape;
    spaceLayout?: 'float' | 'grid';
    introEnabled?: boolean;
    introDuration?: number;
    appreciateDuration?: number;
    appreciateCount?: number;
    appreciateShowTitle?: boolean;
    trash?: TrashEntry[];
    webdav?: {
        url: string;
        user: string;
        filename: string;
        proxy: string;
    };
    backupIncludeWebdav?: boolean;
}
