'use no memo';
import { tx, useUiLanguage , logicalStyle} from '@/lib/i18n';
import { Feather } from '@/components/SafeFeather';
import { router } from 'expo-router';
import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useColors } from '@/hooks/useColors';
import { REVENUECAT_MODE, useSubscription } from '@/lib/subscriptions';
import { deriveSubscriptionState, isSubscriptionTestMode, type SubscriptionDisplayState } from '@/lib/subscription-presentation';

export { deriveSubscriptionState };

const COPY: Record<SubscriptionDisplayState, { title: string; body: string; badge: string; icon: React.ComponentProps<typeof Feather>['name'] }> = {
  active: { get title() { return tx('أنت مشترك في ماكروز برو'); }, get body() { return tx('اشتراكك مؤكد من الخادم. اضغط لعرض التفاصيل.'); }, get badge() { return tx('مشترك'); }, icon: 'award' },
  inactive: { get title() { return tx('اشترك في ماكروز برو'); }, get body() { return tx('لا يوجد اشتراك فعّال على حسابك. اطّلع على الخطط والمزايا.'); }, get badge() { return tx('غير مشترك'); }, icon: 'star' },
  checking: { get title() { return tx('جارٍ التحقق من الاشتراك'); }, get body() { return tx('نتحقق من حالة اشتراكك الآن.'); }, get badge() { return tx('جارٍ التحقق'); }, icon: 'clock' },
  signedOut: { get title() { return tx('ماكروز برو'); }, get body() { return tx('سجّل الدخول لعرض حالة اشتراكك أو الاشتراك.'); }, get badge() { return tx('سجّل الدخول'); }, icon: 'log-in' },
  offline: { get title() { return tx('تعذر التحقق من الاشتراك'); }, get body() { return tx('لا يوجد اتصال الآن. حالتك لم تتغير؛ اضغط للمحاولة من شاشة الاشتراك.'); }, get badge() { return tx('غير متصل'); }, icon: 'wifi-off' },
  unavailable: { get title() { return tx('الاشتراك غير متاح حاليًا'); }, get body() { return tx('خدمة الاشتراك غير مهيأة الآن. اضغط لمعرفة المزيد.'); }, get badge() { return tx('غير متاح'); }, icon: 'pause-circle' },
  error: { get title() { return tx('تعذر التحقق من الاشتراك'); }, get body() { return tx('حدث خطأ أثناء التحقق. اضغط لإعادة المحاولة.'); }, get badge() { return tx('خطأ في التحقق'); }, icon: 'alert-circle' },
};

export function SubscriptionEntry({ variant }: { variant: 'circle' | 'card' }) {
  useUiLanguage();
  const colors = useColors();
  const { server, userId } = useSubscription();
  const state = deriveSubscriptionState(server, userId);
  const copy = COPY[state];
  const testMode = isSubscriptionTestMode(server, REVENUECAT_MODE);
  const open = () => router.push('/subscription');
  const isActive = state === 'active';
  const isWarn = state === 'offline' || state === 'error';

  if (variant === 'circle') {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={tx('الاشتراك: {0}', copy.badge)}
        accessibilityHint={tx('يفتح شاشة الاشتراك')}
        onPress={open}
        testID="subscription-circle"
        hitSlop={8}
        style={logicalStyle(({ pressed }) => [
          styles.circle,
          {
            backgroundColor: isActive ? colors.primary : colors.card,
            borderColor: isActive ? colors.primary : isWarn ? colors.destructive : colors.primary,
            borderStyle: state === 'checking' ? 'dashed' : 'solid',
            opacity: pressed ? 0.7 : 1,
          },
        ])}
      >
        {state === 'checking' ? (
          <ActivityIndicator size="small" color={colors.primary} />
        ) : (
          <Feather name={copy.icon} size={16} color={isActive ? colors.primaryForeground : isWarn ? colors.destructive : colors.primary} />
        )}
        {isActive ? (
          <View style={logicalStyle([styles.circleCheck, { backgroundColor: colors.card, borderColor: colors.primary }])}>
            <Feather name="check" size={8} color={colors.primary} />
          </View>
        ) : null}
      </Pressable>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${copy.title}. ${copy.badge}`}
      onPress={open}
      testID="subscription-card"
      style={logicalStyle(({ pressed }) => [
        styles.card,
        {
          backgroundColor: isActive ? colors.secondary : colors.card,
          borderColor: isActive ? colors.secondary : isWarn ? colors.destructive : colors.primary,
          opacity: pressed ? 0.82 : 1,
        },
      ])}
    >
      <View style={logicalStyle([styles.cardIcon, { backgroundColor: isActive ? colors.primary : colors.accent }])}>
        {state === 'checking' ? (
          <ActivityIndicator size="small" color={colors.accentForeground} />
        ) : (
          <Feather name={copy.icon} size={18} color={isActive ? colors.primaryForeground : colors.accentForeground} />
        )}
      </View>
      <View style={logicalStyle(styles.cardCopy)}>
        <View style={logicalStyle(styles.cardTitleRow)}>
          <Text style={logicalStyle([styles.cardTitle, { color: colors.foreground }])} numberOfLines={1}>{copy.title}</Text>
          <View style={logicalStyle([styles.badge, { backgroundColor: isWarn ? colors.muted : colors.secondary }])}>
            <Text style={logicalStyle([styles.badgeText, { color: isWarn ? colors.destructive : colors.secondaryForeground }])} testID="subscription-card-state">
              {copy.badge}
            </Text>
          </View>
        </View>
        <Text style={logicalStyle([styles.cardBody, { color: colors.mutedForeground }])}>{copy.body}</Text>
        {testMode ? (
          <Text style={logicalStyle([styles.testNote, { color: colors.mutedForeground }])} testID="subscription-test-mode">
            {tx('وضع تجريبي: لا يتم خصم أي مبالغ حقيقية.')}</Text>
        ) : null}
      </View>
      <Feather name="chevron-left" size={18} color={colors.mutedForeground} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  circle: { width: 34, height: 34, borderRadius: 17, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  circleCheck: { position: 'absolute', bottom: -3, left: -3, width: 14, height: 14, borderRadius: 7, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  card: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12, borderWidth: 1.5, borderRadius: 22, padding: 15 },
  cardIcon: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  cardCopy: { flex: 1, alignItems: 'flex-end', gap: 4 },
  cardTitleRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  cardTitle: { fontSize: 14, fontWeight: '800', textAlign: 'right', flexShrink: 1 },
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 20 },
  badgeText: { fontSize: 10, fontWeight: '800' },
  cardBody: { fontSize: 11.5, textAlign: 'right', lineHeight: 17 },
  testNote: { fontSize: 10.5, textAlign: 'right', fontWeight: '700' },
});
