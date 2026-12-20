'use no memo';
import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Feather } from '@/components/SafeFeather';
import { ActionButton, Card, Page, SectionTitle } from '@/components/MacroUI';
import { AppText as Text } from '@/components/AppTypography';
import { useMacro } from '@/context/MacroContext';
import { useFavorites } from '@/context/FavoritesContext';
import { useColors } from '@/hooks/useColors';
import { tx, useUiLanguage, logicalStyle } from '@/lib/i18n';
import { parseAppBackupFile, type AppBackupPayload } from '@/lib/app-backup';
import { todayKey } from '@/context/MacroContext';

type PendingImport = {
  payload: AppBackupPayload;
  summary: ReturnType<ReturnType<typeof useMacro>['previewBackup']>;
};

export default function DataBackupScreen() {
  useUiLanguage();
  const colors = useColors();
  const {
    ready,
    syncStatus,
    entries,
    customFoods,
    weightLogs,
    bodyLogs,
    workoutPlans,
    workoutSessions,
    activeWorkout,
    createBackup,
    previewBackup,
    restoreBackup,
  } = useMacro();
  const { favorites, favoritesReady, importFavoritesFromBackup } = useFavorites();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [pendingImport, setPendingImport] = useState<PendingImport | null>(null);
  const currentSummary = {
    entries: entries.length,
    customFoods: customFoods.length,
    weights: weightLogs.length,
    measurements: bodyLogs.length,
    workoutPlans: workoutPlans.length,
    workoutSessions: workoutSessions.length,
  };

  const exportBackup = async () => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const payload: AppBackupPayload = {
        format: 'macro-tracker-backup',
        version: 1,
        exportedAt: new Date().toISOString(),
        snapshot: createBackup(),
        favorites,
      };
      const content = JSON.stringify(payload, null, 2);
      const filename = `macroza-backup-${todayKey()}.json`;
      if (Platform.OS === 'web') {
        const url = URL.createObjectURL(new Blob([content], { type: 'application/json' }));
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = filename;
        anchor.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      } else {
        const file = new File(Paths.cache, filename);
        file.create({ overwrite: true, intermediates: true });
        file.write(content);
        if (!await Sharing.isAvailableAsync()) throw new Error(tx('المشاركة غير متاحة على هذا الجهاز.'));
        await Sharing.shareAsync(file.uri, {
          mimeType: 'application/json',
          dialogTitle: tx('حفظ نسخة بيانات ماكروز'),
          UTI: 'public.json',
        });
      }
      setNotice(tx('جهزنا ملف النسخة الاحتياطية. اختر مكانًا شخصيًا لحفظه.'));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : tx('تعذر إنشاء النسخة الاحتياطية.'));
    } finally {
      setBusy(false);
    }
  };

  const chooseBackup = async () => {
    setError('');
    setNotice('');
    setPendingImport(null);
    setBusy(true);
    try {
      const selected = await File.pickFileAsync({ mimeTypes: ['application/json', 'text/json'] });
      if (selected.canceled) return;
      if (Number.isFinite(selected.result.size) && selected.result.size > 10 * 1024 * 1024) {
        throw new Error(tx('حجم ملف النسخة يتجاوز 10 ميغابايت.'));
      }
      const payload = parseAppBackupFile(await selected.result.text());
      const summary = previewBackup(payload.snapshot);
      setPendingImport({ payload, summary });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : tx('تعذر قراءة ملف النسخة الاحتياطية.'));
    } finally {
      setBusy(false);
    }
  };

  const confirmRestore = async () => {
    if (!pendingImport || activeWorkout) return;
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const addedFavorites = await importFavoritesFromBackup(pendingImport.payload.favorites);
      const restored = restoreBackup(pendingImport.payload.snapshot);
      setPendingImport(null);
      setNotice(tx('تمت الاستعادة: {0} سجل وجبة، {1} تمرين مكتمل، وأضيفت {2} مفضلة جديدة.', restored.entries, restored.workoutSessions, addedFavorites));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : tx('تعذرت الاستعادة. لم نحذف بياناتك الحالية.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page keyboardAware>
      <View style={logicalStyle(styles.header)}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tx('رجوع')}
          onPress={() => router.back()}
          style={logicalStyle([styles.back, { backgroundColor: colors.muted }])}
        >
          <Feather name="arrow-right" size={19} color={colors.foreground} />
        </Pressable>
        <View style={logicalStyle({ flex: 1, alignItems: 'flex-end', gap: 4 })}>
          <Text accessibilityRole="header" style={logicalStyle([styles.title, { color: colors.foreground }])}>
            {tx('النسخة الاحتياطية لبياناتي')}
          </Text>
          <Text style={logicalStyle([styles.body, { color: colors.mutedForeground }])}>
            {tx('احفظ وجباتك وتمارينك وأوزانك وقياساتك ومفضلاتك في ملف تختار مكانه.')}
          </Text>
        </View>
      </View>

      <Card style={logicalStyle(styles.card)}>
        <SectionTitle>{tx('حفظ نسخة احتياطية')}</SectionTitle>
        <Text style={logicalStyle([styles.body, { color: colors.mutedForeground }])}>
          {tx('ينشئ التطبيق ملف JSON يحتوي بيانات السجل والملف الشخصي والمفضلة. لا يتضمن صور التقدم أو كلمات مرور أو بيانات دفع.')}
        </Text>
        <ActionButton
          title={tx('حفظ النسخة على جهازي')}
          onPress={() => void exportBackup()}
          disabled={!ready || !favoritesReady || busy}
          loading={busy}
          icon={<Feather name="download" size={17} color={colors.primaryForeground} />}
          testID="export-app-backup"
        />
      </Card>

      <Card style={logicalStyle(styles.card)}>
        <SectionTitle>{tx('استعادة نسخة')}</SectionTitle>
        <Text style={logicalStyle([styles.body, { color: colors.mutedForeground }])}>
          {tx('اختر ملفًا صادرًا من ماكروز لمعاينة محتواه قبل الاستعادة. الحد الأقصى 10 ميغابايت.')}
        </Text>
        <ActionButton
          title={tx('اختيار ملف نسخة احتياطية')}
          secondary
          onPress={() => void chooseBackup()}
          disabled={!ready || !favoritesReady || busy || syncStatus === 'syncing'}
          loading={busy}
          icon={<Feather name="folder" size={17} color={colors.secondaryForeground} />}
          testID="choose-app-backup"
        />
        {pendingImport ? (
          <View style={logicalStyle(styles.preview)}>
            <SectionTitle>{tx('معاينة قبل الاستعادة')}</SectionTitle>
            <Text style={logicalStyle([styles.body, { color: colors.foreground }])}>
              {tx('تاريخ التصدير: {0}', new Date(pendingImport.payload.exportedAt).toLocaleString())}
            </Text>
            <Text style={logicalStyle([styles.body, { color: colors.foreground }])}>
              {tx('النسخة: {0} وجبة · {1} طعام مخصص · {2} وزن · {3} قياس · {4} خطة تمرين · {5} جلسة · {6} مفضلة.',
                pendingImport.summary.entries,
                pendingImport.summary.customFoods,
                pendingImport.summary.weights,
                pendingImport.summary.measurements,
                pendingImport.summary.workoutPlans,
                pendingImport.summary.workoutSessions,
                pendingImport.payload.favorites.length)}
            </Text>
            <Text style={logicalStyle([styles.body, { color: colors.mutedForeground }])}>
              {tx('بياناتك الحالية: {0} وجبة · {1} وزن · {2} قياس · {3} جلسة تمرين.', currentSummary.entries, currentSummary.weights, currentSummary.measurements, currentSummary.workoutSessions)}
            </Text>
            <Text style={logicalStyle([styles.warning, { color: colors.destructive }])}>
              {tx('الاستعادة تستبدل سجل الوجبات والملف الشخصي والأوزان والقياسات والتمارين الحالية. المفضلة الموجودة تبقى، وتضاف إليها مفضلات النسخة.')}
            </Text>
            {activeWorkout ? (
              <Text style={logicalStyle([styles.warning, { color: colors.destructive }])}>
                {tx('أنهِ التمرين الجاري أو أوقفه قبل الاستعادة حتى لا تفقده.')}
              </Text>
            ) : null}
            <ActionButton
              title={tx('استعادة واستبدال السجل الحالي')}
              onPress={() => void confirmRestore()}
              disabled={busy || Boolean(activeWorkout) || syncStatus === 'syncing'}
              loading={busy}
              testID="confirm-app-backup-restore"
            />
            <ActionButton
              title={tx('إلغاء')}
              secondary
              onPress={() => setPendingImport(null)}
              disabled={busy}
              testID="cancel-app-backup-restore"
            />
          </View>
        ) : null}
      </Card>

      {error ? <Text accessibilityRole="alert" style={logicalStyle([styles.feedback, { color: colors.destructive }])}>{error}</Text> : null}
      {notice ? <Text accessibilityLiveRegion="polite" style={logicalStyle([styles.feedback, { color: colors.protein }])}>{notice}</Text> : null}
    </Page>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row-reverse', alignItems: 'flex-start', gap: 10 },
  back: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 24, fontWeight: '900', textAlign: 'right', writingDirection: 'rtl' },
  card: { gap: 12 },
  body: { fontSize: 13, lineHeight: 21, textAlign: 'right', writingDirection: 'rtl' },
  warning: { fontSize: 13, lineHeight: 22, textAlign: 'right', writingDirection: 'rtl', fontWeight: '800' },
  preview: { gap: 12, borderTopWidth: 1, borderTopColor: '#d7dce3', paddingTop: 14 },
  feedback: { fontSize: 13, fontWeight: '700', lineHeight: 21, textAlign: 'right', writingDirection: 'rtl' },
});
