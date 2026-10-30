import { Feather } from '@/components/SafeFeather';
import { router } from 'expo-router';
import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useColors } from '@/hooks/useColors';
import { REVENUECAT_MODE, useSubscription } from '@/lib/subscriptions';
import { deriveSubscriptionState, isSubscriptionTestMode, type SubscriptionDisplayState } from '@/lib/subscription-presentation';

export { deriveSubscriptionState };

const COPY: Record<SubscriptionDisplayState, { title: string; body: string; badge: string; icon: React.ComponentProps<typeof Feather>['name'] }> = {
  active: { title: 'أنت مشترك في ماكروز برو', body: 'اشتراكك مؤكد من الخادم. اضغط لعرض التفاصيل.', badge: 'مشترك', icon: 'award' },
  inactive: { title: 'اشترك في ماكروز برو', body: 'لا يوجد اشتراك فعّال على حسابك. اطّلع على الخطط والمزايا.', badge: 'غير مشترك', icon: 'star' },
  checking: { title: 'جارٍ التحقق من الاشتراك', body: 'نتحقق من حالة اشتراكك الآن.', badge: 'جارٍ التحقق', icon: 'clock' },
  signedOut: { title: 'ماكروز برو', body: 'سجّل الدخول لعرض حالة اشتراكك أو الاشتراك.', badge: 'سجّل الدخول', icon: 'log-in' },
  offline: { title: 'تعذر التحقق من الاشتراك', body: 'لا يوجد اتصال الآن. حالتك لم تتغير؛ اضغط للمحاولة من شاشة الاشتراك.', badge: 'غير متصل', icon: 'wifi-off' },
  unavailable: { title: 'الاشتراك غير متاح حاليًا', body: 'خدمة الاشتراك غير مهيأة الآن. اضغط لمعرفة المزيد.', badge: 'غير متاح', icon: 'pause-circle' },
  error: { title: 'تعذر التحقق من الاشتراك', body: 'حدث خطأ أثناء التحقق. اضغط لإعادة المحاولة.', badge: 'خطأ في التحقق', icon: 'alert-circle' },
};

export function SubscriptionEntry({ variant }: { variant: 'circle' | 'card' }) {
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
        accessibilityLabel={`الاشتراك: ${copy.badge}`}
        accessibilityHint="يفتح شاشة الاشتراك"
        onPress={open}
        testID="subscription-circle"
        hitSlop={8}
        style={({ pressed }) => [
          styles.circle,
          {
            backgroundColor: isActive ? colors.primary : colors.card,
            borderColor: isActive ? colors.primary : isWarn ? colors.destructive : colors.primary,
            borderStyle: state === 'checking' ? 'dashed' : 'solid',
            opacity: pressed ? 0.7 : 1,
          },
        ]}
      >
        {state === 'checking' ? (
          <ActivityIndicator size="small" color={colors.primary} />
        ) : (
          <Feather name={copy.icon} size={16} color={isActive ? colors.primaryForeground : isWarn ? colors.destructive : colors.primary} />
        )}
        {isActive ? (
          <View style={[styles.circleCheck, { backgroundColor: colors.card, borderColor: colors.primary }]}>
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
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: isActive ? colors.secondary : colors.card,
          borderColor: isActive ? colors.secondary : isWarn ? colors.destructive : colors.primary,
          opacity: pressed ? 0.82 : 1,
        },
      ]}
    >
      <View style={[styles.cardIcon, { backgroundColor: isActive ? colors.primary : colors.accent }]}>
        {state === 'checking' ? (
          <ActivityIndicator size="small" color={colors.accentForeground} />
        ) : (
          <Feather name={copy.icon} size={18} color={isActive ? colors.primaryForeground : colors.accentForeground} />
        )}
      </View>
      <View style={styles.cardCopy}>
        <View style={styles.cardTitleRow}>
          <Text style={[styles.cardTitle, { color: colors.foreground }]} numberOfLines={1}>{copy.title}</Text>
          <View style={[styles.badge, { backgroundColor: isWarn ? colors.muted : colors.secondary }]}>
            <Text style={[styles.badgeText, { color: isWarn ? colors.destructive : colors.secondaryForeground }]} testID="subscription-card-state">
              {copy.badge}
            </Text>
          </View>
        </View>
        <Text style={[styles.cardBody, { color: colors.mutedForeground }]}>{copy.body}</Text>
        {testMode ? (
          <Text style={[styles.testNote, { color: colors.mutedForeground }]} testID="subscription-test-mode">
            وضع تجريبي: لا يتم خصم أي مبالغ حقيقية.
          </Text>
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
