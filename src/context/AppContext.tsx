import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  UI_STRINGS,
  getLanguageMeta,
  isSupportedLanguage,
  type UiStrings,
} from '../i18n/languages.ts';
import type { Language, ThemeMode } from '../types/tools.ts';

interface AppContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  toggleLang: () => void;
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  t: (ar: string, en: string) => string;
  ui: UiStrings;
  favoriteToolIds: string[];
  recentToolIds: string[];
  toggleFavorite: (toolId: string) => void;
  isFavorite: (toolId: string) => boolean;
  recordRecentTool: (toolId: string) => void;
  clearRecentTools: () => void;
  pendingDroppedFile: File | null;
  setPendingDroppedFile: (file: File | null) => void;
  consumePendingDroppedFile: () => File | null;
}

const AppContext = createContext<AppContextValue | null>(null);

const LANG_KEY = 'image_solutions_lang';
const THEME_KEY = 'image_solutions_theme';
const FAVORITES_KEY = 'image_solutions_favorites_v1';
const RECENT_KEY = 'image_solutions_recent_v1';
const MAX_RECENT_TOOLS = 8;

function readStringArrayStorage(key: string): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === 'string' && item.length > 0);
  } catch {
    return [];
  }
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Language>(() => {
    if (typeof window === 'undefined') return 'ar';
    const saved = window.localStorage.getItem(LANG_KEY);
    return isSupportedLanguage(saved) ? saved : 'ar';
  });

  const [theme, setThemeState] = useState<ThemeMode>(() => {
    if (typeof window === 'undefined') return 'dark';
    const saved = window.localStorage.getItem(THEME_KEY);
    return saved === 'light' ? 'light' : 'dark';
  });

  const [favoriteToolIds, setFavoriteToolIds] = useState<string[]>(() =>
    readStringArrayStorage(FAVORITES_KEY)
  );

  const [recentToolIds, setRecentToolIds] = useState<string[]>(() =>
    readStringArrayStorage(RECENT_KEY).slice(0, MAX_RECENT_TOOLS)
  );

  const [pendingDroppedFile, setPendingDroppedFileState] = useState<File | null>(null);
  const pendingDroppedFileRef = useRef<File | null>(null);

  useEffect(() => {
    const html = document.documentElement;
    const meta = getLanguageMeta(lang);
    html.lang = meta.code;
    html.dir = meta.dir;
    window.localStorage.setItem(LANG_KEY, lang);
  }, [lang]);

  useEffect(() => {
    const html = document.documentElement;
    html.classList.toggle('dark', theme === 'dark');
    window.localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  useEffect(() => {
    try {
      window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(favoriteToolIds));
    } catch {
      // Ignore storage quota issues
    }
  }, [favoriteToolIds]);

  useEffect(() => {
    try {
      window.localStorage.setItem(RECENT_KEY, JSON.stringify(recentToolIds));
    } catch {
      // Ignore storage quota issues
    }
  }, [recentToolIds]);

  const setLang = (next: Language) => setLangState(next);
  const toggleLang = () => setLangState((prev) => (prev === 'ar' ? 'en' : 'ar'));

  const setTheme = (next: ThemeMode) => setThemeState(next);
  const toggleTheme = () => setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark'));

  const t = useCallback((ar: string, en: string) => (lang === 'ar' ? ar : en), [lang]);

  const toggleFavorite = useCallback((toolId: string) => {
    setFavoriteToolIds((prev) =>
      prev.includes(toolId) ? prev.filter((id) => id !== toolId) : [toolId, ...prev]
    );
  }, []);

  const isFavorite = useCallback(
    (toolId: string) => favoriteToolIds.includes(toolId),
    [favoriteToolIds]
  );

  const recordRecentTool = useCallback((toolId: string) => {
    setRecentToolIds((prev) => {
      if (prev[0] === toolId) return prev;
      return [toolId, ...prev.filter((id) => id !== toolId)].slice(0, MAX_RECENT_TOOLS);
    });
  }, []);

  const clearRecentTools = useCallback(() => {
    setRecentToolIds([]);
  }, []);

  const setPendingDroppedFile = useCallback((file: File | null) => {
    pendingDroppedFileRef.current = file;
    setPendingDroppedFileState(file);
  }, []);

  const consumePendingDroppedFile = useCallback(() => {
    const file = pendingDroppedFileRef.current;
    if (!file) return null;
    pendingDroppedFileRef.current = null;
    setPendingDroppedFileState(null);
    return file;
  }, []);

  const ui = UI_STRINGS[lang] ?? UI_STRINGS.en;

  return (
    <AppContext.Provider
      value={{
        lang,
        setLang,
        toggleLang,
        theme,
        setTheme,
        toggleTheme,
        t,
        ui,
        favoriteToolIds,
        recentToolIds,
        toggleFavorite,
        isFavorite,
        recordRecentTool,
        clearRecentTools,
        pendingDroppedFile,
        setPendingDroppedFile,
        consumePendingDroppedFile,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
