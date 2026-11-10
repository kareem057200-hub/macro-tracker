'use no memo';
import { tx, useUiLanguage , logicalStyle} from '@/lib/i18n';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { useAuth, useClerk } from '@clerk/expo';
import { useColors } from '@/hooks/useColors';
import { startupMark } from '@/lib/startup-metrics';
import { UpdateBanner } from '@/components/AppChrome';
import { updatesSupported } from '@/lib/app-updates';

export function StartupGate({ children, onRetry }: { children: React.ReactNode; onRetry: () => void }) {
  useUiLanguage();
  const { isLoaded } = useAuth();
  const clerk = useClerk();
  const [status, setStatus] = useState(clerk.status);
  useEffect(() => {
    const changed = (next: typeof clerk.status) => setStatus(next);
    clerk.on('status', changed, { notify: true });
    return () => clerk.off('status', changed);
  }, [clerk]);
  const resolved = isLoaded && status === 'ready';
  const colors = useColors();
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (resolved) { startupMark('identity'); setSlow(false); return; }
    const timer = setTimeout(() => setSlow(true), 12000);
    return () => clearTimeout(timer);
  }, [resolved]);
  // Never interpret unresolved/offline auth as a guest, or mount private stores.
  if (resolved) return children;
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
