import { AppText as Text } from '@/components/AppTypography';
import { useColors } from '@/hooks/useColors';
import { tx, formatLocalDate } from '@/lib/i18n';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { Image, StyleSheet, View } from 'react-native';

export type AchievementMetrics = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  calorieGoal: number;
  proteinGoal: number;
  streakDays: number;
};

export function ShareAchievementCard({ metrics }: { metrics: AchievementMetrics }) {
  const colors = useColors();
  const calorieProgress = metrics.calorieGoal > 0
    ? Math.max(0, Math.min(1, metrics.calories / metrics.calorieGoal))
    : 0;
  const proteinProgress = metrics.proteinGoal > 0
    ? Math.max(0, Math.min(1, metrics.protein / metrics.proteinGoal))
    : 0;

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <LinearGradient
        colors={[colors.background, colors.card]}
        start={{ x: 0.1, y: 0 }}
        end={{ x: 0.9, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={[styles.orbit, { borderColor: colors.accent }]} />
      <View style={styles.content}>
        <View style={styles.brand}>
          <Image source={require('../assets/images/icon.png')} style={styles.logo} resizeMode="contain" />
          <Text style={[styles.brandName, { color: colors.foreground }]}>{tx('ماكروز')}</Text>
        </View>

        <View style={styles.hero}>
          <Text style={[styles.eyebrow, { color: colors.primary }]}>{tx('إنجاز اليوم')}</Text>
          <Text style={[styles.headline, { color: colors.foreground }]}>{tx('خطوة وراء خطوة')}</Text>
          <Text style={[styles.date, { color: colors.mutedForeground }]}>{formatLocalDate(new Date(), { day: 'numeric', month: 'long' })}</Text>
        </View>

        <View style={[styles.caloriePanel, { backgroundColor: colors.muted }]}>
          <Text style={[styles.metricLabel, { color: colors.mutedForeground }]}>{tx('السعرات المسجلة')}</Text>
          <Text style={[styles.calorieValue, { color: colors.foreground }]}>{Math.round(metrics.calories)}</Text>
          <Text style={[styles.goalText, { color: colors.mutedForeground }]}>{tx('من {0} سعرة', Math.round(metrics.calorieGoal))}</Text>
          <View style={[styles.track, { backgroundColor: colors.border }]}>
            <View style={[styles.fill, { backgroundColor: colors.primary, width: `${calorieProgress * 100}%` }]} />
          </View>
        </View>

        <View style={styles.macroGrid}>
          {[
            { key: 'protein', label: tx('بروتين غ'), value: metrics.protein, progress: proteinProgress, color: colors.protein },
            { key: 'carbs', label: tx('كربوهيدرات غ'), value: metrics.carbs, progress: 0, color: colors.carbs },
            { key: 'fat', label: tx('دهون غ'), value: metrics.fat, progress: 0, color: colors.fat },
          ].map((item) => (
            <View key={item.key} style={[styles.macroItem, { backgroundColor: colors.muted }]}>
              <View style={[styles.macroDot, { backgroundColor: item.color }]} />
              <Text style={[styles.macroValue, { color: colors.foreground }]}>{Math.round(item.value)}{tx(' غ')}</Text>
              <Text style={[styles.macroLabel, { color: colors.mutedForeground }]}>{item.label}</Text>
              {item.key === 'protein' ? (
                <View style={[styles.miniTrack, { backgroundColor: colors.border }]}>
                  <View style={[styles.fill, { backgroundColor: item.color, width: `${item.progress * 100}%` }]} />
                </View>
              ) : null}
            </View>
          ))}
        </View>

        <View style={[styles.streakBadge, { backgroundColor: colors.accent }]}>
          <Text style={[styles.streakValue, { color: colors.accentForeground }]}>{metrics.streakDays}</Text>
          <Text style={[styles.streakLabel, { color: colors.accentForeground }]}>{tx('أيام متابعة')}</Text>
        </View>

        <View style={styles.footer}>
          <Text style={[styles.footerText, { color: colors.mutedForeground }]}>{tx('تقدّمك يستحق الاحتفاء')}</Text>
          <Text style={[styles.footerBrand, { color: colors.primary }]}>{tx('صحّتك، بمتابعتك')}</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    aspectRatio: 9 / 16,
    borderRadius: 26,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  content: { flex: 1, alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: '7%', paddingVertical: '8%' },
  orbit: { position: 'absolute', width: 250, height: 250, borderWidth: 1, borderRadius: 125, right: -100, top: -105, opacity: 0.14 },
  brand: { flexDirection: 'row-reverse', alignItems: 'center', gap: 9 },
  logo: { width: 36, height: 36, borderRadius: 12 },
  brandName: { fontSize: 15, fontWeight: '900' },
  hero: { alignItems: 'center', gap: 7 },
  eyebrow: { fontSize: 13, fontWeight: '800' },
  headline: { fontSize: 27, lineHeight: 36, fontWeight: '900', textAlign: 'center' },
  date: { fontSize: 12, fontWeight: '600' },
  caloriePanel: { width: '100%', borderRadius: 20, paddingHorizontal: 18, paddingVertical: 16, alignItems: 'center', gap: 5 },
  metricLabel: { fontSize: 12, fontWeight: '700' },
  calorieValue: { fontSize: 43, lineHeight: 52, fontWeight: '900', fontVariant: ['tabular-nums'] },
  goalText: { fontSize: 12, fontWeight: '600' },
  track: { width: '100%', height: 7, borderRadius: 4, overflow: 'hidden', marginTop: 8 },
  fill: { height: '100%', borderRadius: 4 },
  macroGrid: { width: '100%', flexDirection: 'row-reverse', gap: 8 },
  macroItem: { flex: 1, alignItems: 'center', borderRadius: 16, paddingVertical: 12, paddingHorizontal: 5, gap: 4 },
  macroDot: { width: 7, height: 7, borderRadius: 4, marginBottom: 2 },
  macroValue: { fontSize: 19, fontWeight: '900', fontVariant: ['tabular-nums'] },
  macroLabel: { fontSize: 10, textAlign: 'center', fontWeight: '700' },
  miniTrack: { width: '80%', height: 4, borderRadius: 3, overflow: 'hidden', marginTop: 5 },
  streakBadge: { borderRadius: 18, paddingHorizontal: 20, paddingVertical: 11, flexDirection: 'row-reverse', alignItems: 'center', gap: 8 },
  streakValue: { fontSize: 21, fontWeight: '900' },
  streakLabel: { fontSize: 12, fontWeight: '800' },
  footer: { alignItems: 'center', gap: 5 },
  footerText: { fontSize: 12, fontWeight: '600' },
  footerBrand: { fontSize: 12, fontWeight: '800' },
});
