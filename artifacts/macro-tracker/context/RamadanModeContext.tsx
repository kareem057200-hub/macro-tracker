import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { usePrivateOwner } from '@/hooks/usePrivateOwner';
import { RAMADAN_MODE_KEY } from '@/lib/ramadan-mode';

type RamadanModeContextValue = {
  enabled: boolean;
  ready: boolean;
  setEnabled: (enabled: boolean) => Promise<void>;
};

const RamadanModeContext = createContext<RamadanModeContextValue | null>(null);

function publishRamadanMode(enabled: boolean) {
  (globalThis as { __macrosRamadanMode?: boolean }).__macrosRamadanMode = enabled;
}

export function RamadanModeProvider({ children }: { children: React.ReactNode }) {
  const owner = usePrivateOwner();
  const storageKey = owner.key(RAMADAN_MODE_KEY);
  const [state, setState] = useState<{ storageKey: string; enabled: boolean; ready: boolean }>({
    storageKey,
    enabled: false,
    ready: false,
  });
  const enabled = state.storageKey === storageKey ? state.enabled : false;
  const ready = state.storageKey === storageKey && state.ready;

  useEffect(() => {
    let active = true;
    void AsyncStorage.getItem(storageKey)
      .then((value) => {
        if (!active) return;
        const isEnabled = value === 'true';
        publishRamadanMode(isEnabled);
        setState({ storageKey, enabled: isEnabled, ready: true });
      })
      .catch(() => {
        if (!active) return;
        publishRamadanMode(false);
        setState({ storageKey, enabled: false, ready: true });
      });
    return () => { active = false; };
  }, [storageKey]);

  const setEnabled = useCallback(async (nextEnabled: boolean) => {
    await AsyncStorage.setItem(storageKey, nextEnabled ? 'true' : 'false');
    publishRamadanMode(nextEnabled);
    setState({ storageKey, enabled: nextEnabled, ready: true });
  }, [storageKey]);

  const value = useMemo(() => ({ enabled, ready, setEnabled }), [enabled, ready, setEnabled]);
  return <RamadanModeContext.Provider value={value}>{children}</RamadanModeContext.Provider>;
}

export function useRamadanMode(): RamadanModeContextValue {
  const value = useContext(RamadanModeContext);
  if (!value) throw new Error('useRamadanMode must be used inside RamadanModeProvider');
  return value;
}

