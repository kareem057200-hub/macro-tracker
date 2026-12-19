import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText as Text } from '@/components/AppTypography';
import { Feather } from '@/components/SafeFeather';
import { Card } from '@/components/MacroUI';
import { useColors } from '@/hooks/useColors';
import { tx, logicalStyle, useUiLanguage } from '@/lib/i18n';
import { earnedStreakBadges, STREAK_BADGES, weeklyChallengeProgress } from '@/lib/weekly-challenge';
import type { DiaryEntry } from '@/context/MacroContext';

export const WeeklyChallengeCard = React.memo(function WeeklyChallengeCard({
  entries,
  proteinGoal,
  streakDays,
  today,
}: {
  entries: DiaryEntry[];
  proteinGoal: number;
  streakDays: number;
  today: string;
}) {
  useUiLanguage();
  const colors = useColors();
  const progress = useMemo(
    () => weeklyChallengeProgress(entries, proteinGoal, today),
    [entries, proteinGoal, today],
  );
  const earned = useMemo(() => new Set(earnedStreakBadges(streakDays).map((badge) => badge.days)), [streakDays]);
  const width = `${Math.min(progress.daysCompleted / progress.targetDays, 1) * 100}%`;

  return (
    <Card style={logicalStyle([styles.card, { backgroundColor: colors.secondary, borderColor: colors.border }])}>
      <View style={logicalStyle(styles.header)}>
        <View style={logicalStyle([styles.icon, { backgroundColor: colors.accent }])}>
          <Feather name="award" size={17} color={colors.accentForeground} />
        </View>
        <View style={logicalStyle(styles.headingCopy)}>
          <Text style={logicalStyle([styles.title, { color: colors.foreground }])}>{tx('تحدي الأسبوع')}</Text>
          <Text style={logicalStyle([styles.subtitle, { color: colors.mutedForeground }])}>
            {tx('حقّق هدف البروتين 5 أيام هذا الأسبوع')}
          </Text>
        </View>
      </View>
      <View style={logicalStyle(styles.progressRow)}>
        <View style={logicalStyle([styles.track, { backgroundColor: colors.muted }])}>
          <View style={logicalStyle([styles.fill, { width, backgroundColor: colors.primary }])} />
        </View>
        <Text style={logicalStyle([styles.progressText, { color: colors.foreground }])}>
          {tx('{0} من {1} أيام', progress.daysCompleted, progress.targetDays)}
        </Text>
      </View>
      {progress.completed ? (
        <Text accessibilityLiveRegion="polite" style={logicalStyle([styles.completed, { color: colors.primary }])}>
          {tx('أنجزت تحدي الأسبوع — أداء رائع!')}
        </Text>
      ) : null}
      <View style={logicalStyle(styles.badges)}>
        {STREAK_BADGES.map((badge) => {
          const isEarned = earned.has(badge.days);
          return (
            <View
              key={badge.days}
              accessibilityLabel={tx('{0} يوم: {1}', badge.days, tx(badge.label))}
              style={logicalStyle([
                styles.badge,
                {
                  backgroundColor: isEarned ? colors.accent : colors.card,
                  borderColor: colors.border,
                },
              ])}
            >
              <Feather name={isEarned ? 'award' : 'lock'} size={13} color={isEarned ? colors.accentForeground : colors.mutedForeground} />
              <Text style={logicalStyle([styles.badgeText, { color: isEarned ? colors.accentForeground : colors.mutedForeground }])}>
                {tx(badge.label)}
              </Text>
              <Text style={logicalStyle([styles.badgeDays, { color: isEarned ? colors.accentForeground : colors.mutedForeground }])}>
                {badge.days}
              </Text>
            </View>
          );
        })}
      </View>
    </Card>
  );
});

const styles = StyleSheet.create({
  card: { gap: 12, padding: 14, borderWidth: 1 },
  header: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10 },
  icon: { width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  headingCopy: { flex: 1, alignItems: 'flex-end', gap: 3 },
  title: { fontSize: 14, fontWeight: '800', textAlign: 'right' },
  subtitle: { fontSize: 11, textAlign: 'right' },
  progressRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10 },
  track: { flex: 1, height: 7, overflow: 'hidden', borderRadius: 6 },
  fill: { height: '100%', borderRadius: 6 },
  progressText: { minWidth: 56, fontSize: 11, fontWeight: '800', textAlign: 'right' },
  completed: { fontSize: 12, fontWeight: '800', textAlign: 'right' },
  badges: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 6 },
  badge: { flexDirection: 'row-reverse', alignItems: 'center', gap: 4, borderWidth: 1, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 6 },
  badgeText: { fontSize: 9, fontWeight: '700' },
  badgeDays: { fontSize: 9, fontWeight: '900' },
});
