import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { useAuth } from '@clerk/expo';
import { useColors } from '@/hooks/useColors';
import { startupMark } from '@/lib/startup-metrics';

export function StartupGate({ children, onRetry }: { children: React.ReactNode; onRetry: () => void }) {
  const { isLoaded } = useAuth();
  const colors = useColors();
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (isLoaded) { startupMark('identity'); setSlow(false); return; }
    const timer = setTimeout(() => setSlow(true), 12000);
    return () => clearTimeout(timer);
  }, [isLoaded]);
  // Never interpret unresolved/offline auth as a guest, or mount private stores.
  if (isLoaded) return children;
  return <View testID="startup-wait" style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 28, backgroundColor: colors.background }}>
    <ActivityIndicator color={colors.primary} />
    <Text style={{ color: colors.foreground, textAlign: 'center' }}>
      {slow ? 'تأخر التحقق من الحساب. تحقق من الاتصال وأعد المحاولة؛ بياناتك لم تتغير.' : 'جارٍ فتح ماكروز والتحقق من الحساب…'}
    </Text>
    {slow && <Pressable accessibilityRole="button" testID="startup-retry" onPress={onRetry}
      style={{ padding: 16, backgroundColor: colors.primary, borderRadius: 12 }}>
      <Text style={{ color: colors.primaryForeground }}>إعادة المحاولة</Text>
    </Pressable>}
  </View>;
}
