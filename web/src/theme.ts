import { useEffect, useState } from 'react';

export type ThemeChoice = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

const STORAGE_KEY = 'mv_theme';

export const THEME_OPTIONS: { value: ThemeChoice; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

export const PIE_PALETTES: Record<ResolvedTheme, string[]> = {
  light: ['#2563eb', '#059669', '#d97706', '#dc2626', '#7c3aed', '#db2777', '#0891b2', '#ea580c', '#65a30d', '#c026d3', '#0d9488', '#ca8a04'],
  dark: ['#60a5fa', '#34d399', '#fbbf24', '#f87171', '#a78bfa', '#f472b6', '#22d3ee', '#fb923c', '#a3e635', '#e879f9', '#2dd4bf', '#facc15'],
};

export const BAR_COLOR: Record<ResolvedTheme, string> = {
  light: '#2563eb',
  dark: '#58a6ff',
};

export function getStoredTheme(): ThemeChoice {
  const value = localStorage.getItem(STORAGE_KEY);
  return value === 'light' || value === 'dark' ? value : 'system';
}

export function resolveTheme(): ResolvedTheme {
  const attr = document.documentElement.getAttribute('data-theme');
  if (attr === 'light' || attr === 'dark') return attr;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function applyTheme(choice: ThemeChoice): void {
  const root = document.documentElement;
  if (choice === 'system') {
    root.removeAttribute('data-theme');
    localStorage.removeItem(STORAGE_KEY);
  } else {
    root.setAttribute('data-theme', choice);
    localStorage.setItem(STORAGE_KEY, choice);
  }
  window.dispatchEvent(new Event('themechange'));
}

export function useResolvedTheme(): ResolvedTheme {
  const [theme, setTheme] = useState<ResolvedTheme>(resolveTheme);

  useEffect(() => {
    const update = () => setTheme(resolveTheme());
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    window.addEventListener('themechange', update);
    media.addEventListener('change', update);
    return () => {
      window.removeEventListener('themechange', update);
      media.removeEventListener('change', update);
    };
  }, []);

  return theme;
}
