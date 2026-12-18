import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Appearance, Platform } from 'react-native';
import colors, { accentSwatches } from '@/constants/colors';

export type ThemeChoice = keyof typeof colors.themes;
export type ThemeMode = 'system' | 'light' | 'dark';
export type AccentChoice = keyof typeof accentSwatches;
export type DashboardLayout = 'compact' | 'classic';
const THEME_STORAGE_KEY = 'macro-tracker-device-theme-v1';
const THEME_MODE_STORAGE_KEY = 'macro-tracker-device-theme-mode-v1';
const THEME_ACCENT_STORAGE_KEY = 'macro-tracker-device-theme-accent-v1';
const DASHBOARD_LAYOUT_STORAGE_KEY = 'macro-tracker-device-dashboard-layout-v1';

type ThemeContextValue = {
  theme: ThemeChoice;
  setTheme: (theme: ThemeChoice) => void;
  colorMode: ThemeMode;
  setColorMode: (mode: ThemeMode) => void;
  accent: AccentChoice;
  setAccent: (accent: AccentChoice) => void;
  dashboardLayout: DashboardLayout;
  setDashboardLayout: (layout: DashboardLayout) => void;
};

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'charcoalGold',
  setTheme: () => {},
  colorMode: 'dark',
  setColorMode: () => {},
  accent: 'theme',
  setAccent: () => {},
  dashboardLayout: 'compact',
  setDashboardLayout: () => {},
});

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeChoice>('charcoalGold');
  const [colorMode, setColorModeState] = useState<ThemeMode>('dark');
  const [accent, setAccentState] = useState<AccentChoice>('theme');
  const [dashboardLayout, setDashboardLayoutState] = useState<DashboardLayout>('compact');

  useEffect(() => {
    let active = true;
    Promise.all([
      AsyncStorage.getItem(THEME_STORAGE_KEY),
      AsyncStorage.getItem(THEME_MODE_STORAGE_KEY),
      AsyncStorage.getItem(THEME_ACCENT_STORAGE_KEY),
      AsyncStorage.getItem(DASHBOARD_LAYOUT_STORAGE_KEY),
    ])
      .then(([storedTheme, storedMode, storedAccent, storedDashboardLayout]) => {
        if (!active) return;
        if (storedTheme && Object.prototype.hasOwnProperty.call(colors.themes, storedTheme)) {
          setThemeState(storedTheme as ThemeChoice);
        }
        if (storedMode === 'system' || storedMode === 'light' || storedMode === 'dark') {
          setColorModeState(storedMode);
        }
        if (storedAccent && Object.prototype.hasOwnProperty.call(accentSwatches, storedAccent)) {
          setAccentState(storedAccent as AccentChoice);
        }
        if (storedDashboardLayout === 'compact' || storedDashboardLayout === 'classic') {
          setDashboardLayoutState(storedDashboardLayout);
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'web') {
      Appearance.setColorScheme(colorMode === 'system' ? 'unspecified' : colorMode);
    }
  }, [colorMode]);

  const setTheme = useCallback((next: ThemeChoice) => {
    setThemeState(next);
    AsyncStorage.setItem(THEME_STORAGE_KEY, next).catch(() => {});
  }, []);
  const setColorMode = useCallback((next: ThemeMode) => {
    setColorModeState(next);
    AsyncStorage.setItem(THEME_MODE_STORAGE_KEY, next).catch(() => {});
  }, []);
  const setAccent = useCallback((next: AccentChoice) => {
    setAccentState(next);
    AsyncStorage.setItem(THEME_ACCENT_STORAGE_KEY, next).catch(() => {});
  }, []);
  const setDashboardLayout = useCallback((next: DashboardLayout) => {
    setDashboardLayoutState(next);
    AsyncStorage.setItem(DASHBOARD_LAYOUT_STORAGE_KEY, next).catch(() => {});
  }, []);
  const value = useMemo(
    () => ({ theme, setTheme, colorMode, setColorMode, accent, setAccent, dashboardLayout, setDashboardLayout }),
    [theme, setTheme, colorMode, setColorMode, accent, setAccent, dashboardLayout, setDashboardLayout],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useThemePreference() {
  return useContext(ThemeContext);
}
