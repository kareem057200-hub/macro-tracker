'use no memo';
import { tx, useUiLanguage , logicalStyle} from '@/lib/i18n';
import { Feather } from '@/components/SafeFeather';
import { getGetAppContentQueryKey, useGetAppContent } from '@workspace/api-client-react';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import { Card } from '@/components/MacroUI';
import { useColors } from '@/hooks/useColors';

export function RemoteContentCard() {
  useUiLanguage();
  const colors = useColors();
  const [focused, setFocused] = useState(false);
  useFocusEffect(useCallback(() => {
    setFocused(true);
    return () => setFocused(false);
  }, []));
  const [appState, setAppState] = useState(AppState.currentState);
  const visible = focused && appState === 'active';
  const query = useGetAppContent({
    query: {
      queryKey: getGetAppContentQueryKey(),
      enabled: visible,
      refetchInterval: visible ? 60_000 : false,
      refetchIntervalInBackground: false,
      gcTime: 0,
      retry: 1,
    },
  });
  useEffect(() => {
    const sub = AppState.addEventListener('change', setAppState);
    return () => sub.remove();
  }, []);

  const content = query.data;
  // Never show stale content (or coupons) after a failed request.
  if (!visible || query.isError || !content || !content.enabled || !content.title.trim() || !content.message.trim()) return null;
  const code = content.playPromoCode.trim();

  return (
    <Card style={logicalStyle(styles.card)}>
      <View style={logicalStyle(styles.header)}>
        <View style={logicalStyle([styles.icon, { backgroundColor: colors.accent }])}>
          <Feather name="bell" size={18} color={colors.accentForeground} />
        </View>
        <Text style={logicalStyle([styles.title, { color: colors.foreground }])} testID="remote-content-title">{content.title}</Text>
      </View>
      <Text style={logicalStyle([styles.body, { color: colors.foreground }])}>{content.message}</Text>
      {code ? (
        <View style={logicalStyle([styles.codeBox, { backgroundColor: colors.secondary, borderColor: colors.border }])}>
          <Text style={logicalStyle([styles.codeLabel, { color: colors.mutedForeground }])}>{tx('رمز Google Play (اضغط مطولًا للنسخ)')}</Text>
          <Text selectable style={logicalStyle([styles.code, { color: colors.secondaryForeground }])} testID="remote-content-code">{code}</Text>
          <Text style={logicalStyle([styles.note, { color: colors.mutedForeground }])}>
            {tx('يُستخدم الرمز عبر Google Play عند الاشتراك أو من خيار استرداد الرموز في متجر Play. تحدد Google Play أهلية حسابك والسعر النهائي، وقد لا ينطبق الرمز على كل حساب.')}</Text>
        </View>
      ) : null}
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/subscription')}
        style={logicalStyle(({ pressed }) => [styles.action, { backgroundColor: colors.primary, opacity: pressed ? 0.8 : 1 }])}
        testID="remote-content-subscription"
      >
        <Feather name="award" size={15} color={colors.primaryForeground} />
        <Text style={logicalStyle([styles.actionText, { color: colors.primaryForeground }])}>{tx('عرض خيارات الاشتراك')}</Text>
      </Pressable>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: 12 },
  header: { flexDirection: 'row-reverse', alignItems: 'center', gap: 11 },
  icon: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontSize: 16, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  body: { fontSize: 13, lineHeight: 21, textAlign: 'right', writingDirection: 'rtl' },
  codeBox: { borderWidth: 1, borderRadius: 14, padding: 12, gap: 6, alignItems: 'flex-end' },
  codeLabel: { fontSize: 10.5, fontWeight: '700', textAlign: 'right' },
  code: { fontSize: 18, fontWeight: '800', letterSpacing: 1, alignSelf: 'center' },
  note: { fontSize: 10.5, lineHeight: 17, textAlign: 'right', writingDirection: 'rtl' },
  action: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 7, borderRadius: 14, paddingVertical: 12 },
  actionText: { fontSize: 12, fontWeight: '800' },
});
