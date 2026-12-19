import { Feather } from '@/components/SafeFeather';
import { Card } from '@/components/MacroUI';
import { useColors } from '@/hooks/useColors';
import { useI18n, logicalStyle } from '@/lib/i18n';
import { getDailyNutritionTip } from '@/lib/nutrition-tips';
import { router } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppText as Text } from '@/components/AppTypography';

export function NutritionTipPreview() {
  const colors = useColors();
  const { language, row, start, textAlign, writingDirection } = useI18n();
  const tip = getDailyNutritionTip();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={language === 'ar' ? 'افتح النصائح الغذائية' : 'Open nutrition tips'}
      accessibilityHint={language === 'ar' ? 'اقرأ المعلومة اليومية وتصفح جميع النصائح' : 'Read today’s tip and browse all tips'}
      onPress={() => router.push('/nutrition-tips')}
      testID="open-nutrition-tips"
    >
      <Card style={logicalStyle([styles.card, { borderColor: colors.accent }])}>
        <View style={logicalStyle([styles.icon, { backgroundColor: colors.accent }])}>
          <Feather name="book-open" size={18} color={colors.accentForeground} />
        </View>
        <View style={logicalStyle([styles.copy, { alignItems: start }])}>
          <View style={logicalStyle([styles.metaRow, { flexDirection: row }])}>
            <Text style={logicalStyle([styles.eyebrow, { color: colors.primary, textAlign, writingDirection }])}>
              {language === 'ar' ? 'معلومة غذائية' : 'Nutrition note'}
            </Text>
            <Text style={logicalStyle([styles.badge, { color: colors.mutedForeground, backgroundColor: colors.muted }])}>
              {language === 'ar' ? 'معلومة اليوم' : 'Today'}
            </Text>
          </View>
          <Text numberOfLines={1} style={logicalStyle([styles.title, { color: colors.foreground, textAlign, writingDirection }])}>
            {tip.title[language]}
          </Text>
          <Text numberOfLines={2} style={logicalStyle([styles.summary, { color: colors.mutedForeground, textAlign, writingDirection }])}>
            {tip.truth[language]}
          </Text>
          <View style={logicalStyle([styles.footer, { flexDirection: row }])}>
            <Text style={logicalStyle([styles.link, { color: colors.primary }])}>
              {language === 'ar' ? 'اكتشف كل النصائح' : 'Explore all tips'}
            </Text>
            <Feather name={language === 'ar' ? 'arrow-left' : 'arrow-right'} size={15} color={colors.primary} />
          </View>
        </View>
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row-reverse', alignItems: 'flex-start', gap: 12, paddingVertical: 15 },
  icon: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1, alignItems: 'flex-end', gap: 5 },
  metaRow: { width: '100%', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  eyebrow: { fontSize: 12, fontWeight: '800' },
  badge: { fontSize: 10, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 20, overflow: 'hidden' },
  title: { width: '100%', fontSize: 15, fontWeight: '800' },
  summary: { width: '100%', fontSize: 12, lineHeight: 19 },
  footer: { alignItems: 'center', gap: 5, marginTop: 3 },
  link: { fontSize: 12, fontWeight: '800' },
});
