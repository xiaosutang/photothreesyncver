
import { useEffect } from 'react';
import { useLocalStorage } from './useLocalStorage';
import { Theme, ThemeMode, AlbumShape } from '../../types';
import { STORAGE_KEYS } from '../utils/backup';

const themes: Theme[] = [
    {
        name: '默认',
        light: { '--primary': '#3b82f6', '--background': '#f1f5f9', '--background-alt': '#e2e8f0', '--text-primary': '#1e293b', '--text-secondary': '#64748b', '--border': '#cbd5e1', '--card': '#ffffff' },
        dark: { '--primary': '#3b82f6', '--background': '#0f172a', '--background-alt': '#1e293b', '--text-primary': '#f1f5f9', '--text-secondary': '#94a3b8', '--border': '#334155', '--card': '#1e293b' },
    },
    {
        name: '薄暮',
        light: { '--primary': '#f97316', '--background': '#fef3c7', '--background-alt': '#fde68a', '--text-primary': '#422006', '--text-secondary': '#78350f', '--border': '#fcd34d', '--card': '#fffbeb' },
        dark: { '--primary': '#f97316', '--background': '#262626', '--background-alt': '#404040', '--text-primary': '#fef3c7', '--text-secondary': '#fde68a', '--border': '#525252', '--card': '#171717' },
    },
    {
        name: '薄荷',
        light: { '--primary': '#10b981', '--background': '#f0fdf4', '--background-alt': '#dcfce7', '--text-primary': '#14532d', '--text-secondary': '#15803d', '--border': '#bbf7d0', '--card': '#ffffff' },
        dark: { '--primary': '#10b981', '--background': '#132A2B', '--background-alt': '#1E3C3D', '--text-primary': '#d1fae5', '--text-secondary': '#a7f3d0', '--border': '#345A5A', '--card': '#1A3334' },
    },
    {
        name: '玫瑰',
        light: { '--primary': '#ec4899', '--background': '#fff1f2', '--background-alt': '#ffe4e6', '--text-primary': '#5b21b6', '--text-secondary': '#9d174d', '--border': '#fecdd3', '--card': '#ffffff' },
        dark: { '--primary': '#ec4899', '--background': '#2E112A', '--background-alt': '#4D1D46', '--text-primary': '#fce7f3', '--text-secondary': '#fbcfe8', '--border': '#6B2A61', '--card': '#3E1738' },
    },
    {
        name: '海洋',
        light: { '--primary': '#0ea5e9', '--background': '#f0f9ff', '--background-alt': '#e0f2fe', '--text-primary': '#0c4a6e', '--text-secondary': '#0369a1', '--border': '#bae6fd', '--card': '#ffffff' },
        dark: { '--primary': '#0ea5e9', '--background': '#1B233D', '--background-alt': '#263155', '--text-primary': '#e0f2fe', '--text-secondary': '#bae6fd', '--border': '#3A466D', '--card': '#202A4A' },
    },
    {
        name: '石墨',
        light: { '--primary': '#64748b', '--background': '#f8fafc', '--background-alt': '#f1f5f9', '--text-primary': '#1e293b', '--text-secondary': '#475569', '--border': '#e2e8f0', '--card': '#ffffff' },
        dark: { '--primary': '#94a3b8', '--background': '#1e293b', '--background-alt': '#334155', '--text-primary': '#f1f5f9', '--text-secondary': '#cbd5e1', '--border': '#475569', '--card': '#0f172a' },
    },
    {
        name: '薰衣草',
        light: { '--primary': '#8b5cf6', '--background': '#f5f3ff', '--background-alt': '#ede9fe', '--text-primary': '#4c1d95', '--text-secondary': '#6d28d9', '--border': '#ddd6fe', '--card': '#ffffff' },
        dark: { '--primary': '#8b5cf6', '--background': '#201A39', '--background-alt': '#2D2550', '--text-primary': '#ede9fe', '--text-secondary': '#ddd6fe', '--border': '#423874', '--card': '#261F44' },
    },
    {
        name: '柑橘',
        light: { '--primary': '#f59e0b', '--background': '#fffbeb', '--background-alt': '#fef3c7', '--text-primary': '#78350f', '--text-secondary': '#b45309', '--border': '#fde68a', '--card': '#ffffff' },
        dark: { '--primary': '#f59e0b', '--background': '#2A1D0D', '--background-alt': '#483112', '--text-primary': '#fef3c7', '--text-secondary': '#fde68a', '--border': '#604214', '--card': '#392610' },
    },
    {
        name: '森林',
        light: { '--primary': '#22c55e', '--background': '#f0fdf4', '--background-alt': '#dcfce7', '--text-primary': '#14532d', '--text-secondary': '#166534', '--border': '#bbf7d0', '--card': '#ffffff' },
        dark: { '--primary': '#22c55e', '--background': '#122B1B', '--background-alt': '#1A3F28', '--text-primary': '#dcfce7', '--text-secondary': '#bbf7d0', '--border': '#29583A', '--card': '#163321' },
    },
    {
        name: '绯红',
        light: { '--primary': '#ef4444', '--background': '#fef2f2', '--background-alt': '#fee2e2', '--text-primary': '#7f1d1d', '--text-secondary': '#b91c1c', '--border': '#fecaca', '--card': '#ffffff' },
        dark: { '--primary': '#ef4444', '--background': '#2B1212', '--background-alt': '#481A1A', '--text-primary': '#fee2e2', '--text-secondary': '#fecaca', '--border': '#672020', '--card': '#3A1616' },
    },
];

const getInitialMode = (): ThemeMode => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return 'light';
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
};

export function useTheme() {
    const [themeName, setThemeName] = useLocalStorage<string>(STORAGE_KEYS.themeName, '默认');
    const [mode, setMode] = useLocalStorage<ThemeMode>(STORAGE_KEYS.mode, getInitialMode());
    const [isDeluxe, setIsDeluxe] = useLocalStorage<boolean>(STORAGE_KEYS.deluxe, false);
    const [albumShape, setAlbumShape] = useLocalStorage<AlbumShape>(STORAGE_KEYS.albumShape, 'standard');

    useEffect(() => {
        const selectedTheme = themes.find(t => t.name === themeName) || themes[0];
        const colors = mode === 'dark' ? selectedTheme.dark : selectedTheme.light;
        
        const root = document.documentElement;
        
        Object.entries(colors).forEach(([key, value]) => {
            root.style.setProperty(key, value);
        });
        
        const themeColorMeta = document.querySelector('meta[name="theme-color"]');

        if (mode === 'dark') {
            root.classList.add('dark');
            if (themeColorMeta) {
                themeColorMeta.setAttribute('content', colors['--card']);
            }
        } else {
            root.classList.remove('dark');
            if (themeColorMeta) {
                themeColorMeta.setAttribute('content', colors['--background']);
            }
        }

    }, [themeName, mode]);

    return {
        themeName,
        setThemeName,
        mode,
        setMode,
        isDeluxe,
        setIsDeluxe,
        albumShape,
        setAlbumShape
    };
}

export { themes };
