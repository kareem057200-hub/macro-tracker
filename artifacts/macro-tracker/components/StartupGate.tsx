'use no memo';
import { tx, useUiLanguage , logicalStyle} from '@/lib/i18n';
import React, { createContext, useContext, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { useAuth, useClerk } from '@clerk/expo';
import * as SecureStore from 'expo-secure-store';
import { useColors } from '@/hooks/useColors';
import { startupMark } from '@/lib/startup-metrics';
import { UpdateBanner } from '@/components/AppChrome';
import { updatesSupported } from '@/lib/app-updates';
import {
  encodeStartupOfflineIdentity,
  parseStartupOfflineIdentity,
  STARTUP_OFFLINE_IDENTITY_KEY,
  type StartupOfflineIdentity,
} from '@/lib/startup-offline-identity';

const OfflineIdentityContext = createContext<StartupOfflineIdentity | null>(null);
export function useStartupOfflineIdentity() {
  return useContext(OfflineIdentityContext);
}

export function StartupGate({ children, onRetry }: { children: React.ReactNode; onRetry: () => void }) {
  useUiLanguage();
  const { isLoaded, isSignedIn, userId } = useAuth();
  const clerk = useClerk();
  const [status, setStatus] = useState(clerk.status);
  const [cachedIdentity, setCachedIdentity] = useState<StartupOfflineIdentity | null>(null);
  useEffect(() => {
    const changed = (next: typeof clerk.status) => setStatus(next);
    clerk.on('status', changed, { notify: true });
    return () => clerk.off('status', changed);
  }, [clerk]);
  const resolved = isLoaded && status === 'ready';
  const colors = useColors();
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!resolved) return undefined;
    startupMark('identity');
    setSlow(false);
    setCachedIdentity(null);
    const identity: StartupOfflineIdentity | null = isSignedIn && userId
      ? { kind: 'account', userId }
      : isSignedIn === false ? { kind: 'guest' } : null;
    if (identity) {
      void SecureStore.setItemAsync(STARTUP_OFFLINE_IDENTITY_KEY, encodeStartupOfflineIdentity(identity)).catch(() => {});
    }
    return undefined;
  }, [resolved, isSignedIn, userId]);
  useEffect(() => {
    if (resolved) return undefined;
    let active = true;
    const timer = setTimeout(() => {
      setSlow(true);
      void SecureStore.getItemAsync(STARTUP_OFFLINE_IDENTITY_KEY)
        .then((value) => {
          if (active) setCachedIdentity(parseStartupOfflineIdentity(value));
        })
        .catch(() => {
          if (active) setCachedIdentity(null);
        });
    }, 12000);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [resolved]);
  // Open only a previously verified owner's device-local store, never a guessed guest/account.
  if (resolved) return children;
  if (slow && cachedIdentity) {
    return <OfflineIdentityContext.Provider value={cachedIdentity}>{children}</OfflineIdentityContext.Provider>;
  }
  return <View testID="startup-wait" style={logicalStyle({ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 28, backgroundColor: colors.background })}>
    <ActivityIndicator color={colors.primary} />
    <Text style={logicalStyle({ color: colors.foreground, textAlign: 'center' })}>
      {slow ? tx('تأخر التحقق من الحساب. تحقق من الاتصال وأعد المحاولة؛ بياناتك لم تتغير.') : tx('جارٍ فتح ماكروز والتحقق من الحساب…')}
    </Text>
    {slow && <Pressable accessibilityRole="button" testID="startup-retry" onPress={onRetry}
      style={logicalStyle({ padding: 16, backgroundColor: colors.primary, borderRadius: 12 })}>
      <Text style={logicalStyle({ color: colors.primaryForeground })}>{tx('إعادة المحاولة')}</Text>
    </Pressable>}
    {slow && updatesSupported && <UpdateBanner alwaysShow />}
  </View>;
}
