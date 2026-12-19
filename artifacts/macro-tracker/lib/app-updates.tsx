import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Updates from 'expo-updates';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Alert, AppState, Platform } from 'react-native';
import { translate } from '@/lib/i18n';
import { canCheck, foregroundCheckDue, installPrompt, isDeferred, shouldAutoFetch, type UpdatePhase } from '@/lib/update-policy';

export type { UpdatePhase };

const DEFER_KEY = 'macros.update-deferred-id.v1';
const STARTUP_DELAY_MS = 5000; // never compete with auth/fonts/providers

/** Native store/dev-client build with expo-updates enabled. Web and Expo Go never touch the module. */
export const updatesSupported =
  Platform.OS !== 'web' &&
  Constants.executionEnvironment !== ExecutionEnvironment.StoreClient &&
  (() => { try { return Updates.isEnabled; } catch { return false; } })();

// ---- unsaved work registry: recordings/drafts register themselves so restart can warn ----
const unsaved = new Set<string>();
export function markUnsavedWork(id: string, active: boolean) { if (active) unsaved.add(id); else unsaved.delete(id); }
export function unsavedWorkCount() { return unsaved.size; }
/** Call in any screen holding a recording or unsaved draft: useUnsavedWork('manual-food', dirty). */
export function useUnsavedWork(id: string, active: boolean) {
  useEffect(() => { markUnsavedWork(id, active); return () => markUnsavedWork(id, false); }, [id, active]);
}

function looksOffline(error: unknown) {
  const msg = String((error as { message?: string })?.message ?? error).toLowerCase();
  return /network|offline|timed? ?out|unreachable|internet|connection|failed to fetch/.test(msg);
}

type UpdateValue = {
  phase: UpdatePhase;
  /** true when the available update was deferred, so the banner stays quiet. */
  deferred: boolean;
  check: (manual?: boolean) => Promise<void>;
  download: () => Promise<void>;
  install: () => void;
  defer: () => void;
};

const Ctx = createContext<UpdateValue | null>(null);

export function AppUpdateProvider({ children }: { children: ReactNode }) {
  const [phase, setPhase] = useState<UpdatePhase>(updatesSupported ? 'idle' : 'unsupported');
  const [deferred, setDeferred] = useState(false);
  const availableId = useRef<string | null>(null);
  const lastCheck = useRef(0);
  const busy = useRef(false);
  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  const fetchAvailable = useCallback(async () => {
    setPhase('downloading');
    try {
      const result = await Updates.fetchUpdateAsync();
      setPhase(result.isNew ? 'ready' : 'idle');
    } catch (error) {
      setPhase(looksOffline(error) ? 'offline' : 'error');
    }
  }, []);

  const check = useCallback(async (manual = false) => {
    // Never re-check once something is downloading or waiting to install.
    if (!canCheck(phaseRef.current, busy.current, updatesSupported)) return;
    busy.current = true;
    lastCheck.current = Date.now();
    if (manual) setPhase('checking');
    try {
      // Manifest check only. The bundle is fetched solely after the user taps Download.
      const result = await Updates.checkForUpdateAsync();
      if (result.isAvailable) {
        const id = (result.manifest as { id?: string } | undefined)?.id ?? 'unknown';
        availableId.current = id;
        const deferredId = await AsyncStorage.getItem(DEFER_KEY).catch(() => null);
        setDeferred(isDeferred(manual, deferredId, id));
        setPhase('available');
        if (shouldAutoFetch(manual, phaseRef.current, updatesSupported)) {
          await fetchAvailable();
        }
      } else {
        setPhase('idle');
      }
    } catch (error) {
      setPhase(looksOffline(error) ? 'offline' : manual ? 'error' : 'idle');
    } finally {
      busy.current = false;
    }
  }, [fetchAvailable]);

  useEffect(() => {
    if (!updatesSupported) return;
    const timer = setTimeout(() => { void check(false); }, STARTUP_DELAY_MS);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active' && foregroundCheckDue(Date.now(), lastCheck.current)) void check(false);
    });
    return () => { clearTimeout(timer); sub.remove(); };
  }, [check]);

  const download = useCallback(async () => {
    if (!updatesSupported || phaseRef.current !== 'available' || busy.current) return;
    busy.current = true;
    try {
      await fetchAvailable();
    } finally {
      busy.current = false;
    }
  }, [fetchAvailable]);

  const install = useCallback(() => {
    if (!updatesSupported || phaseRef.current !== 'ready') return;
    const count = unsavedWorkCount();
    const { body, destructive } = installPrompt(count, { body: translate('upd.confirmBody'), unsaved: (n) => translate('upd.confirmUnsaved', { count: n }) });
    if (count === 0) {
      void Updates.reloadAsync().catch(() => setPhase('error'));
      return;
    }
    Alert.alert(translate('upd.confirmTitle'), body, [
      { text: translate('common.cancel'), style: 'cancel' },
      {
        text: translate('upd.confirmGo'),
        style: destructive ? 'destructive' : 'default',
        onPress: () => { void Updates.reloadAsync().catch(() => setPhase('error')); },
      },
    ]);
  }, []);

  const defer = useCallback(() => {
    setDeferred(true);
    if (availableId.current) void AsyncStorage.setItem(DEFER_KEY, availableId.current).catch(() => {});
  }, []);

  const value = useMemo(() => ({ phase, deferred, check, download, install, defer }), [phase, deferred, check, download, install, defer]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

const FALLBACK: UpdateValue = { phase: 'unsupported', deferred: true, check: async () => {}, download: async () => {}, install: () => {}, defer: () => {} };
export function useAppUpdates() { return useContext(Ctx) ?? FALLBACK; }
