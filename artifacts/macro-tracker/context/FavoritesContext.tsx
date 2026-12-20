'use no memo';
import { tx, useUiLanguage , logicalStyle} from '@/lib/i18n';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Alert, AppState, Platform } from 'react-native';
import React, { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useSession } from '@clerk/expo';
import { syncAccountFavorites } from '@workspace/api-client-react';
import type { FoodSearchProduct } from '@/lib/foods';
import { canSyncFavorites, FavoritesStore, favoriteKey, type FavoritesStatus } from '@/lib/favorites-store';
export { favoriteKey } from '@/lib/favorites-store';

type FavoritesValue = {
  favorites: FoodSearchProduct[];
  favoritesReady: boolean;
  favoritesSyncStatus: FavoritesStatus;
  retryFavoritesSync: () => void;
  isFavorite: (food: { id: string; barcode?: string }) => boolean;
  toggleFavorite: (food: FoodSearchProduct) => void;
  importFavoritesFromBackup: (foods: FoodSearchProduct[]) => Promise<number>;
};
const FavoritesContext = createContext<FavoritesValue | null>(null);

export function FavoritesProvider({ children, userId, offlineMode = false }: { children: ReactNode; userId: string | null; offlineMode?: boolean }) {
  useUiLanguage();
  // Remount on ownership changes; an old request can never touch the new store.
  return <AccountFavorites key={`${userId ?? 'guest'}:${offlineMode ? 'offline' : 'online'}`} userId={userId} offlineMode={offlineMode}>{children}</AccountFavorites>;
}

function AccountFavorites({ children, userId, offlineMode }: { children: ReactNode; userId: string | null; offlineMode: boolean }) {
  const uiLang = useUiLanguage();
  const canSync = canSyncFavorites(userId, offlineMode);
  const { session } = useSession();
  const sessionRef = useRef(session);
  sessionRef.current = session;
  const [, render] = useState(0);
  const [store] = useState(() => new FavoritesStore(userId, AsyncStorage, async (entries) => {
    // Capture this session's getter rather than the mutable global auth getter.
    const ownerSession = sessionRef.current;
    if (ownerSession?.user.id !== userId) throw new Error('Account changed');
    const token = await ownerSession.getToken();
    if (!token) throw new Error('Sign-in required');
    return syncAccountFavorites({ entries }, { headers: { Authorization: `Bearer ${token}` } });
  }, () => render((value) => value + 1), canSync));
  const retry = () => {
    if (store.ready) void store.sync(true);
    else void store.load().then(() => store.sync(true)).catch(() => {
      Alert.alert(tx('تعذّر تحميل المفضلة'), tx('لم نغيّر محفوظاتك. أعد المحاولة.'), [
        { text: tx('لاحقًا'), style: 'cancel' }, { text: tx('إعادة المحاولة'), onPress: retry },
      ]);
    });
  };
  useEffect(() => {
    store.start();
    retry();
    if (!canSync) return () => store.stop();
    const timer = setInterval(() => { void store.sync(); }, 15000);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void store.sync();
    });
    const online = () => { void store.sync(); };
    if (Platform.OS === 'web') window.addEventListener('online', online);
    return () => {
      store.stop();
      clearInterval(timer);
      subscription.remove();
      if (Platform.OS === 'web') window.removeEventListener('online', online);
    };
  }, [canSync, store]);
  const favorites = store.favorites;
  const value = useMemo<FavoritesValue>(() => ({
    favorites, favoritesReady: store.ready, favoritesSyncStatus: store.status,
    retryFavoritesSync: retry,
    isFavorite: (food) => favorites.some((value) => favoriteKey(value) === favoriteKey(food)),
    toggleFavorite: (food) => {
      if (!store.ready) { retry(); return; }
      void store.toggle(food).then(() => store.sync()).catch((error) =>
        Alert.alert(tx('لم تُحفظ المفضلة'), error instanceof Error && error.message === tx('المفضلة ممتلئة. احذف منتجًا قبل إضافة منتج جديد.')
          ? error.message : tx('تعذّر الحفظ على الجهاز. حاول مرة أخرى.')));
    },
    importFavoritesFromBackup: async (foods) => {
      const added = await store.addFromBackup(foods);
      void store.sync();
      return added;
    },
  }), [favorites, store, store.ready, store.status, uiLang]);
  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>;
}

export function useFavorites() {
  useUiLanguage();
  const value = useContext(FavoritesContext);
  if (!value) throw new Error('useFavorites must be used inside FavoritesProvider');
  return value;
}
