import AsyncStorage from '@react-native-async-storage/async-storage';
import { Alert, type PressableStateCallbackType } from 'react-native';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { DICTIONARY, type DictKey } from '@/lib/i18n-dictionary';
import EN_STRINGS from '@/lib/i18n-en.json';

export type AppLanguage = 'ar' | 'en';
export const STORAGE_KEY = 'macros.ui-language.v1';

// Module-level mirror so non-React code (API client, alerts) can read the current language.
let currentLanguage: AppLanguage = 'ar';
function setCurrentLanguage(language: AppLanguage) {
  currentLanguage = language;
  (globalThis as { __macrosLocale?: AppLanguage }).__macrosLocale = language;
}
setCurrentLanguage(currentLanguage);
export function getCurrentLanguage(): AppLanguage { return currentLanguage; }

/**
 * Make an existing React Native style follow the active text direction. This is
 * display-only: it never mutates the caller's StyleSheet object or stored data.
 */
export function logicalStyle<T>(style: (state: PressableStateCallbackType) => T, lang?: AppLanguage): (state: PressableStateCallbackType) => T;
export function logicalStyle(style: any, lang?: AppLanguage): any;
export function logicalStyle(style: any, lang: AppLanguage = currentLanguage): any {
  if (typeof style === 'function') return (...args: any[]) => logicalStyle(style(...args), lang);
  if (Array.isArray(style)) return style.map((part) => logicalStyle(part, lang));
  if (!style || typeof style !== 'object') return style;
  const result = { ...style };
  if (lang !== 'en') return result;
  if (result.textAlign === 'right') result.textAlign = 'left';
  if (result.writingDirection === 'rtl') result.writingDirection = 'ltr';
  if (result.direction === 'rtl') result.direction = 'ltr';
  if (result.flexDirection === 'row-reverse') result.flexDirection = 'row';
  const pairedEdges = [
    ['paddingLeft', 'paddingRight'], ['marginLeft', 'marginRight'],
    ['left', 'right'],
    ['borderLeftWidth', 'borderRightWidth'], ['borderTopLeftRadius', 'borderTopRightRadius'],
    ['borderBottomLeftRadius', 'borderBottomRightRadius'],
  ];
  for (const [left, right] of pairedEdges) {
    const leftValue = result[left];
    const rightValue = result[right];
    if (leftValue !== undefined || rightValue !== undefined) {
      delete result[left];
      delete result[right];
      if (rightValue !== undefined) result[left] = rightValue;
      if (leftValue !== undefined) result[right] = leftValue;
    }
  }
  return result;
}

/** Non-hook translator for callbacks/alerts created outside render. */
export function translate(key: DictKey, vars?: Record<string, string | number>, lang: AppLanguage = currentLanguage) {
  const entry = DICTIONARY[key];
  let text: string = entry ? entry[lang] : key;
  if (vars) for (const [k, v] of Object.entries(vars)) text = text.split(`{${k}}`).join(String(v));
  return text;
}

const EN: Record<string, string> = EN_STRINGS as Record<string, string>;
const listeners = new Set<() => void>();

/**
 * Translate an AUTHORED Arabic source literal. Positional {0},{1}… are filled with the
 * provided runtime values, which are never translated (user names, notes, numbers, IDs).
 * Missing English entries return the Arabic text (reported by scripts/i18n-audit).
 */
export function tx(source: string, ...values: unknown[]): string {
  let text = source;
  if (currentLanguage === 'en') {
    const lead = source.match(/^\s*/)?.[0] ?? '';
    const trail = source.match(/\s*$/)?.[0] ?? '';
    const hit = EN[source.trim()];
    if (hit) text = lead + hit + trail;
  }
  if (values.length) text = text.replace(/\{(\d+)\}/g, (m, i) => (Number(i) < values.length ? String(values[Number(i)] ?? '') : m));
  return text;
}
(globalThis as { __macrosTx?: typeof tx }).__macrosTx = tx;
export function hasEnglish(source: string) { return !!EN[source.trim()]; }

/** Module-level display string arrays: each index access is translated at read time. */
export function txArray<T extends string>(items: T[]): T[] {
  return new Proxy(items, {
    get(target, prop, receiver) {
      if (typeof prop === 'string' && /^\d+$/.test(prop)) return tx(target[Number(prop)]);
      return Reflect.get(target, prop, receiver);
    },
  });
}

export type Direction = {
  isRTL: boolean;
  /** Use instead of a hardcoded 'row-reverse' (the app does not flip I18nManager, so no restart is needed). */
  row: 'row' | 'row-reverse';
  textAlign: 'left' | 'right';
  writingDirection: 'ltr' | 'rtl';
  start: 'flex-start' | 'flex-end';
  end: 'flex-start' | 'flex-end';
  backIcon: 'arrow-left' | 'arrow-right';
  forwardIcon: 'chevron-left' | 'chevron-right';
};

function directionFor(lang: AppLanguage): Direction {
  const rtl = lang === 'ar';
  return {
    isRTL: rtl,
    row: rtl ? 'row-reverse' : 'row',
    textAlign: rtl ? 'right' : 'left',
    writingDirection: rtl ? 'rtl' : 'ltr',
    start: rtl ? 'flex-end' : 'flex-start',
    end: rtl ? 'flex-start' : 'flex-end',
    backIcon: rtl ? 'arrow-right' : 'arrow-left',
    forwardIcon: rtl ? 'chevron-left' : 'chevron-right',
  };
}

type I18nValue = Direction & {
  language: AppLanguage;
  ready: boolean;
  persistError: string | null;
  setLanguage: (lang: AppLanguage) => void;
  toggleLanguage: () => void;
  t: (key: DictKey, vars?: Record<string, string | number>) => string;
  formatNumber: (value: number, maxFractionDigits?: number) => string;
  formatDate: (date: Date, opts?: Intl.DateTimeFormatOptions) => string;
};

const I18nContext = createContext<I18nValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  // Arabic renders immediately; the stored choice is applied when read. Never blocks startup.
  const [language, setLanguageState] = useState<AppLanguage>('ar');
  const [ready, setReady] = useState(false);
  const [persistError, setPersistError] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((value) => {
        if (!alive) return;
        if (value === 'en' || value === 'ar') { setCurrentLanguage(value); setLanguageState(value); }
      })
      .catch(() => { if (alive) setPersistError('read'); })
      .finally(() => { if (alive) setReady(true); });
    return () => { alive = false; };
  }, []);

  const setLanguage = useCallback((lang: AppLanguage) => {
    const previous = currentLanguage;
    setCurrentLanguage(lang);
    setLanguageState(lang);
    listeners.forEach((l) => l());
    AsyncStorage.setItem(STORAGE_KEY, lang)
      .then(() => setPersistError(null))
      .catch(() => {
        // Keep UI and storage consistent: revert now and tell the user, never silently on next launch.
        setCurrentLanguage(previous);
        setLanguageState(previous);
        listeners.forEach((l) => l());
        setPersistError('write');
        Alert.alert(translate('lang.saveFailedTitle', undefined, previous), translate('lang.saveFailedBody', undefined, previous));
      });
  }, []);
  const toggleLanguage = useCallback(() => setLanguage(currentLanguage === 'ar' ? 'en' : 'ar'), [setLanguage]);

  const value = useMemo<I18nValue>(() => {
    const locale = language === 'ar' ? 'ar-SA-u-nu-latn' : 'en-GB';
    return {
      ...directionFor(language),
      language,
      ready,
      persistError,
      setLanguage,
      toggleLanguage,
      t: (key, vars) => translate(key, vars, language),
      formatNumber: (n, max = 0) => {
        try { return new Intl.NumberFormat(locale, { maximumFractionDigits: max }).format(n); } catch { return String(n); }
      },
      formatDate: (d, opts) => {
        try { return new Intl.DateTimeFormat(locale, opts ?? { weekday: 'long', day: 'numeric', month: 'long' }).format(d); } catch { return d.toDateString(); }
      },
    };
  }, [language, ready, persistError, setLanguage, toggleLanguage]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

const FALLBACK: I18nValue = {
  ...directionFor('ar'), language: 'ar', ready: false, persistError: null,
  setLanguage: () => {}, toggleLanguage: () => {},
  t: (key, vars) => translate(key, vars, 'ar'),
  formatNumber: (n) => String(n), formatDate: (d) => d.toDateString(),
};

export function useI18n(): I18nValue {
  return useContext(I18nContext) ?? FALLBACK;
}

/** Subscribes a component to language changes (re-render only; no remount). */
export function useUiLanguage(): AppLanguage {
  return useI18n().language;
}

/** Locale-aware date text for authored date displays. */
export function formatLocalDate(date: Date, opts: Intl.DateTimeFormatOptions) {
  const locale = currentLanguage === 'ar' ? 'ar-SA' : 'en-GB';
  try { return date.toLocaleDateString(locale, opts); } catch { return date.toDateString(); }
}
export function uiLocale() { return currentLanguage === 'ar' ? 'ar-SA' : 'en-GB'; }

const DEFAULT_MEAL_NAMES = ['الفطور', 'الغداء', 'العشاء', 'وجبة خفيفة'];
/** Display-only label for a stored meal name. Stored names stay Arabic identities; user-created names pass through. */
export function mealLabel(name: string): string {
  if (!DEFAULT_MEAL_NAMES.includes(name)) return name;
  const ramadanMode = (globalThis as { __macrosRamadanMode?: boolean }).__macrosRamadanMode === true;
  if (ramadanMode) {
    if (name === 'الفطور') return tx('السحور');
    if (name === 'الغداء') return tx('سناك');
    if (name === 'العشاء') return tx('الإفطار');
    if (name === 'وجبة خفيفة') return tx('سناك إضافي');
  }
  return tx(name);
}
