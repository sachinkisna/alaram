import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { THEMES, type ThemePalette } from '../constants/theme';
import type { ThemeId } from '../types/alarm';

const STORAGE_THEME_KEY = '@smartwake_theme_v1';

interface ThemeContextValue {
  theme: ThemePalette;
  themeId: ThemeId;
  setThemeId: (id: ThemeId) => void;
  pickerVisible: boolean;
  openThemePicker: () => void;
  closeThemePicker: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [themeId, setThemeIdState] = useState<ThemeId>('obsidian');
  const [pickerVisible, setPickerVisible] = useState(false);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(STORAGE_THEME_KEY)
      .then((saved) => {
        if (!active || !saved) return;
        if (saved in THEMES) {
          setThemeIdState(saved as ThemeId);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const theme = THEMES[themeId] ?? THEMES.obsidian;

  // Keep web document root synced so scrollbars, focus rings, and viewport canvas match active theme
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const html = document.documentElement;
    if (theme.isDark) {
      html.classList.add('dark');
      html.style.colorScheme = 'dark';
    } else {
      html.classList.remove('dark');
      html.style.colorScheme = 'light';
    }
    html.style.setProperty('--app-bg', theme.bg);
    html.style.setProperty('--app-text', theme.textPrimary);
    html.style.setProperty('--app-accent', theme.accent);
    document.body.style.backgroundColor = theme.bg;
    document.body.style.color = theme.textPrimary;

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme.bg);
    }
  }, [theme]);

  const setThemeId = useCallback((id: ThemeId) => {
    setThemeIdState(id);
    AsyncStorage.setItem(STORAGE_THEME_KEY, id).catch(() => {});
  }, []);

  const openThemePicker = useCallback(() => setPickerVisible(true), []);
  const closeThemePicker = useCallback(() => setPickerVisible(false), []);

  const value = useMemo(
    () => ({
      theme,
      themeId,
      setThemeId,
      pickerVisible,
      openThemePicker,
      closeThemePicker,
    }),
    [theme, themeId, setThemeId, pickerVisible, openThemePicker, closeThemePicker]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used inside ThemeProvider');
  }
  return ctx;
}
