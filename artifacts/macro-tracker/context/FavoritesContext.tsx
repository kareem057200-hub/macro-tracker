import AsyncStorage from '@react-native-async-storage/async-storage';
import { Alert } from 'react-native';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { FoodSearchProduct } from '@/lib/foods';

/**
 * Favorites are stored on the device only, in a namespace separate from the
 * synced diary snapshot, keyed per account (or guest). This keeps the cloud
 * sync contract untouched and prevents personal data mixing between accounts.
 */
const FAVORITES_KEY = 'macro-tracker-favorites-v1';
const FAVORITES_LIMIT = 300;

export function favoriteKey(food: { id: string; barcode?: string }): string {
  return food.barcode || food.id;
}

type FavoritesValue = {
  favorites: FoodSearchProduct[];
  favoritesReady: boolean;
  isFavorite: (food: { id: string; barcode?: string }) => boolean;
  toggleFavorite: (food: FoodSearchProduct) => void;
};

const FavoritesContext = createContext<FavoritesValue | null>(null);

export function FavoritesProvider({ children, userId }: { children: ReactNode; userId: string | null }) {
  const storageKey = `${FAVORITES_KEY}:${userId ? `user:${userId}` : 'guest'}`;
  const [favorites, setFavorites] = useState<FoodSearchProduct[]>([]);
  const [favoritesReady, setReady] = useState(false);
  const [readAttempt, setReadAttempt] = useState(0);
  const savingRef = useRef(false);
  const keyRef = useRef(storageKey);

  useEffect(() => {
    let active = true;
    keyRef.current = storageKey;
    setReady(false);
    setFavorites([]);
    AsyncStorage.getItem(storageKey)
      .then((raw) => {
        if (!active || !raw) return;
        const parsed = JSON.parse(raw) as unknown;
        if (!Array.isArray(parsed) || parsed.some((item) => !item || typeof item.id !== 'string')) {
          throw new Error('Invalid favorites');
        }
        setFavorites(parsed as FoodSearchProduct[]);
      })
      .then(() => {
        if (active) setReady(true);
      })
      .catch(() => {
        if (!active) return;
        Alert.alert('تعذّر تحميل المفضلة', 'لم نغيّر محفوظاتك. أعد المحاولة لتتمكن من تعديل المفضلة.', [
          { text: 'لاحقًا', style: 'cancel' },
          { text: 'إعادة المحاولة', onPress: () => setReadAttempt((n) => n + 1) },
        ]);
      });
    return () => {
      active = false;
    };
  }, [storageKey, readAttempt]);

  const keys = useMemo(() => new Set(favorites.map(favoriteKey)), [favorites]);
  const isFavorite = useCallback((food: { id: string; barcode?: string }) => keys.has(favoriteKey(food)), [keys]);
  const toggleFavorite = useCallback((food: FoodSearchProduct) => {
    if (!favoritesReady) {
      setReadAttempt((n) => n + 1);
      return;
    }
    if (savingRef.current) return;
    const key = favoriteKey(food);
    const exists = favorites.some((item) => favoriteKey(item) === key);
    if (!exists && favorites.length >= FAVORITES_LIMIT) {
      Alert.alert('المفضلة ممتلئة', 'احذف منتجًا من المفضلة قبل إضافة منتج جديد.');
      return;
    }
    const next = exists ? favorites.filter((item) => favoriteKey(item) !== key) : [food, ...favorites];
    savingRef.current = true;
    void AsyncStorage.setItem(storageKey, JSON.stringify(next))
      .then(() => {
        if (keyRef.current === storageKey) setFavorites(next);
      })
      .catch(() => Alert.alert('لم تُحفظ المفضلة', 'تعذّر الحفظ على الجهاز. حاول مرة أخرى.'))
      .finally(() => { savingRef.current = false; });
  }, [favorites, favoritesReady, storageKey]);

  const value = useMemo(
    () => ({ favorites, favoritesReady, isFavorite, toggleFavorite }),
    [favorites, favoritesReady, isFavorite, toggleFavorite],
  );
  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>;
}

export function useFavorites() {
  const value = useContext(FavoritesContext);
  if (!value) throw new Error('useFavorites must be used inside FavoritesProvider');
  return value;
}
