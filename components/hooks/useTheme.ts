import { useEffect } from 'react';
import { useLocalStorage } from './useLocalStorage';
import { Theme, ThemeMode, AlbumShape } from '../../types';
import { STORAGE_KEYS } from '../utils/backup';

const LIGHT_SURFACE: Theme['light'] = {
    '--background': '#f6f7f9',
    '--background-alt': '#eef0f3',
    '--card': '#ffffff',
    '--text-primary': '#111318',
    '--text-secondary': '#6b7280',
    '--border': '#e4e6eb',
    '--primary': '#3f57c9',
};

const DARK_SURFACE: Theme['dark'] = {
    '--background': '#0b0c0f',
    '--background-alt': '#16181d',
    '--card': '#121419',
    '--text-primary': '#f4f5f7',
    '--text-secondary': '#9aa0aa',
    '--border': '#24272f',
    '--primary': '#5b74e0',
};

const theme = (name: string, lightAccent: string, darkAccent: string): Theme => ({
    name,
    light: { ...LIGHT_SURFACE, '--primary': lightAccent },
    dark: { ...DARK_SURFACE, '--primary': darkAccent },
});

const themes: Theme[] = [
    theme('默认', '#3f57c9', '#5b74e0'),
    theme('薄暮', '#b8652f', '#cf7d45'),
    theme('薄荷', '#347a5a', '#4f9a78'),
    theme('玫瑰', '#b3486c', '#cc6a8b'),
    theme('海洋', '#2f6f99', '#4b8fb8'),
    theme('石墨', '#4b5563', '#6b7686'),
    theme('薰衣草', '#6f5eb0', '#8b7bcc'),
    theme('柑橘', '#a9741f', '#c4903a'),
    theme('森林', '#356b45', '#4d8a60'),
    theme('绯红', '#a83f3f', '#c25a5a'),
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
