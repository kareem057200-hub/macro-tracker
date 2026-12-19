import { Feather } from '@/components/SafeFeather';
import { ShareAchievementCard } from '@/components/ShareAchievementCard';
import { ActionButton, Card, Heading, Page } from '@/components/MacroUI';
import { AppText as Text } from '@/components/AppTypography';
import { calculateFoodLoggingStreak } from '@/lib/logging-streak';
import { useMacro, todayKey } from '@/context/MacroContext';
import { useColors } from '@/hooks/useColors';
import { useUiLanguage, tx, logicalStyle } from '@/lib/i18n';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy';
import { router } from 'expo-router';
import React, { useMemo, useRef, useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, View } from 'react-native';

export default function ShareAchievementScreen() {
  useUiLanguage();
  const colors = useColors();
  const { entries, goals } = useMacro();
  const cardRef = useRef<View>(null);
  const [sharing, setSharing] = useState(false);
  const [shareError, setShareError] = useState('');
  const today = todayKey();
  const metrics = useMemo(() => {
    const todayEntries = entries.filter((entry) => entry.date === today);
    return {
      calories: todayEntries.reduce((sum, entry) => sum + entry.calories, 0),
      protein: todayEntries.reduce((sum, entry) => sum + entry.protein, 0),
      carbs: todayEntries.reduce((sum, entry) => sum + entry.carbs, 0),
      fat: todayEntries.reduce((sum, entry) => sum + entry.fat, 0),
      calorieGoal: goals.calories,
      proteinGoal: goals.protein,
      streakDays: calculateFoodLoggingStreak(entries, today).days,
    };
  }, [entries, goals.calories, goals.protein, today]);

  const share = async () => {
    if (sharing) return;
    if (Platform.OS === 'web') {
      setShareError(tx('مشاركة الصورة تعمل من تطبيق الجوال المثبت.'));
      return;
    }
    setSharing(true);
    setShareError('');
    let uri: string | null = null;
    try {
      if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is unavailable');
      if (!cardRef.current) throw new Error('Achievement card is unavailable');
      uri = await captureRef(cardRef, {
        format: 'png',
        quality: 1,
        result: 'tmpfile',
        width: 1080,
        height: 1920,
      });
      await Sharing.shareAsync(uri, {
        mimeType: 'image/png',
        dialogTitle: tx('شارك إنجازك'),
        UTI: 'public.png',
      });
    } catch {
      setShareError(tx('تعذر تجهيز الصورة للمشاركة. حاول مرة أخرى.'));
    } finally {
      if (uri) await FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => {});
      setSharing(false);
    }
  };

  return (
    <Page>
      <View style={styles.topBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tx('رجوع')}
          onPress={() => router.canGoBack() ? router.back() : router.replace('/(tabs)')}
          style={[styles.backButton, { backgroundColor: colors.muted }]}
          testID="achievement-back"
        >
          <Feather name="arrow-right" size={19} color={colors.foreground} />
        </Pressable>
        <View style={styles.heading}>
          <Heading title={tx('بطاقة إنجازك')} subtitle={tx('شارك تقدم اليوم دون معلومات شخصية')} />
        </View>
      </View>

      <View ref={cardRef} collapsable={false} style={styles.preview}>
        <ShareAchievementCard metrics={metrics} />
      </View>
      <Card style={styles.privacyCard}>
        <Text style={[styles.privacyText, { color: colors.mutedForeground }]}>
          {tx('تتضمن البطاقة السعرات والماكروز وأيام المتابعة فقط. لا نضيف البريد أو الوزن أو صورك.')}
        </Text>
      </Card>
      {shareError ? (
        <Card style={[styles.errorCard, { borderColor: colors.destructive }]}>
          <Text style={[styles.errorText, { color: colors.destructive }]}>{shareError}</Text>
        </Card>
      ) : null}
      <ActionButton
        title={sharing ? tx('جارٍ تجهيز البطاقة') : tx('شارك الصورة')}
        onPress={() => void share()}
        disabled={sharing || Platform.OS === 'web'}
        icon={<Feather name="share-2" size={17} color={colors.primaryForeground} />}
        testID="share-achievement"
      />
      {Platform.OS === 'web' ? (
        <Text style={[styles.webNote, { color: colors.mutedForeground }]}>{tx('افتح هذه البطاقة من تطبيق الجوال لمشاركتها كصورة.')}</Text>
      ) : null}
    </Page>
  );
}

const styles = StyleSheet.create({
  topBar: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12, marginBottom: 12 },
  backButton: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  heading: { flex: 1, alignItems: 'flex-end' },
  preview: { width: '100%', maxWidth: 430, alignSelf: 'center' },
  privacyCard: { marginTop: 12 },
  privacyText: { fontSize: 13, lineHeight: 20, textAlign: 'right' },
  errorCard: { borderWidth: 1, marginTop: 8 },
  errorText: { fontSize: 13, textAlign: 'right' },
  webNote: { fontSize: 12, textAlign: 'center', marginTop: 8 },
});
