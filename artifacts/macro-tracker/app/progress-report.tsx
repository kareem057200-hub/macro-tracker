'use no memo';
import React, { useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';
import { IBMPlexSansArabic_400Regular } from '@expo-google-fonts/ibm-plex-sans-arabic/400Regular';
import { Feather } from '@/components/SafeFeather';
import { ActionButton, Card, Field, Page, SectionTitle } from '@/components/MacroUI';
import { AppText as Text } from '@/components/AppTypography';
import { useMacro, todayKey } from '@/context/MacroContext';
import { useColors } from '@/hooks/useColors';
import { useI18n, tx, useUiLanguage, type AppLanguage, logicalStyle } from '@/lib/i18n';
import { buildProgressReportData } from '@/lib/progress-report-data';
import { buildProgressReportHtml } from '@/lib/progress-report-html';
import { getLibraryExercise } from '@/lib/exercise-library';

type Period = '7' | '15' | '20' | '30' | 'custom';

const exerciseCategory = (libraryId?: string | null) => getLibraryExercise(libraryId)?.category;

function shiftDate(dateKey: string, days: number) {
  const date = new Date(`${dateKey}T12:00:00`);
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function Choice({ label, selected, onPress, testID }: {
  label: string;
  selected: boolean;
  onPress: () => void;
  testID: string;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={onPress}
      testID={testID}
      style={logicalStyle(({ pressed }) => [
        styles.choice,
        {
          borderColor: selected ? colors.primary : colors.border,
          backgroundColor: selected ? colors.secondary : colors.card,
          opacity: pressed ? 0.76 : 1,
        },
      ])}
    >
      <Text style={logicalStyle([styles.choiceText, { color: selected ? colors.secondaryForeground : colors.foreground }])}>{label}</Text>
    </Pressable>
  );
}

export default function ProgressReportScreen() {
  useUiLanguage();
  const { language } = useI18n();
  const colors = useColors();
  const { ready, entries, workoutSessions, weightLogs, bodyLogs, personalProfile } = useMacro();
  const today = todayKey();
  const [period, setPeriod] = useState<Period>('7');
  const [customStart, setCustomStart] = useState(shiftDate(today, -6));
  const [customEnd, setCustomEnd] = useState(today);
  const [reportLanguage, setReportLanguage] = useState<AppLanguage>(language);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const start = period === 'custom' ? customStart.trim() : shiftDate(today, -Number(period) + 1);
  const end = period === 'custom' ? customEnd.trim() : today;
  const report = useMemo(
    () => buildProgressReportData({
      start,
      end,
      entries,
      workoutSessions,
      weightLogs,
      bodyLogs,
      currentWeightKg: personalProfile?.currentWeightKg,
      exerciseCategory,
    }),
    [start, end, entries, workoutSessions, weightLogs, bodyLogs, personalProfile?.currentWeightKg],
  );
  const customDatesValid = period !== 'custom' || Boolean(report);

  const generate = async () => {
    setError('');
    if (!ready) return;
    if (!report) {
      setError(tx('تحقق من تاريخ البداية والنهاية؛ استخدم صيغة سنة-شهر-يوم.'));
      return;
    }
    setBusy(true);
    try {
      let arabicFontBase64: string | undefined;
      if (reportLanguage === 'ar') {
        try {
          const fontAsset = Asset.fromModule(IBMPlexSansArabic_400Regular);
          await fontAsset.downloadAsync();
          if (!fontAsset.localUri) throw new Error('Arabic font asset unavailable');
          arabicFontBase64 = await new File(fontAsset.localUri).base64();
        } catch (cause) {
          if (Platform.OS !== 'web') throw cause;
        }
      }
      const html = buildProgressReportHtml(report, reportLanguage, arabicFontBase64);
      if (Platform.OS === 'web') {
        const printWindow = window.open('', '_blank');
        if (!printWindow) throw new Error(tx('اسمح بفتح نافذة الطباعة لإنشاء ملف PDF.'));
        printWindow.document.open();
        printWindow.document.write(html);
        printWindow.document.close();
        printWindow.focus();
        printWindow.print();
        return;
      }
      const file = await Print.printToFileAsync({ html, base64: false });
      const available = await Sharing.isAvailableAsync();
      if (!available) throw new Error(tx('المشاركة غير متاحة على هذا الجهاز.'));
      await Sharing.shareAsync(file.uri, {
        mimeType: 'application/pdf',
        dialogTitle: tx('تصدير وإرسال للمدرب'),
        UTI: 'com.adobe.pdf',
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : tx('تعذر إنشاء التقرير. حاول مرة أخرى.'));
    } finally {
      setBusy(false);
    }
  };

  const periodOptions: Array<{ value: Period; label: string }> = [
    { value: '7', label: tx('7 أيام') },
    { value: '15', label: tx('15 يومًا') },
    { value: '20', label: tx('20 يومًا') },
    { value: '30', label: tx('30 يومًا') },
    { value: 'custom', label: tx('فترة مخصصة') },
  ];

  return (
    <Page keyboardAware>
      <View style={logicalStyle(styles.header)}>
        <Pressable accessibilityRole="button" accessibilityLabel={tx('رجوع')} onPress={() => router.back()} style={logicalStyle(styles.back)}>
          <Feather name="arrow-right" size={19} color={colors.foreground} />
        </Pressable>
        <View style={logicalStyle(styles.headerCopy)}>
          <Text accessibilityRole="header" style={logicalStyle([styles.title, { color: colors.foreground }])}>{tx('تقرير التقدم')}</Text>
          <Text style={logicalStyle([styles.subtitle, { color: colors.mutedForeground }])}>{tx('جهّز تقريرًا خاصًا لمشاركته مع مدربك أو طبيبك.')}</Text>
        </View>
      </View>

      <Card style={logicalStyle(styles.card)}>
        <SectionTitle>{tx('الفترة')}</SectionTitle>
        <View style={logicalStyle(styles.choiceGrid)}>
          {periodOptions.map((option) => (
            <Choice
              key={option.value}
              label={option.label}
              selected={period === option.value}
              onPress={() => setPeriod(option.value)}
              testID={`report-period-${option.value}`}
            />
          ))}
        </View>
        {period === 'custom' ? (
          <View style={logicalStyle(styles.dateRow)}>
            <View style={logicalStyle(styles.dateField)}>
              <Field label={tx('تاريخ البداية')} value={customStart} onChangeText={setCustomStart} placeholder="YYYY-MM-DD" autoCapitalize="none" testID="report-start-date" />
            </View>
            <View style={logicalStyle(styles.dateField)}>
              <Field label={tx('تاريخ النهاية')} value={customEnd} onChangeText={setCustomEnd} placeholder="YYYY-MM-DD" autoCapitalize="none" testID="report-end-date" />
            </View>
          </View>
        ) : null}
        {period === 'custom' && !customDatesValid ? (
          <Text style={logicalStyle([styles.note, { color: colors.destructive }])}>{tx('أدخل تاريخين صحيحين، واجعل تاريخ البداية قبل النهاية أو مساويًا لها.')}</Text>
        ) : null}
      </Card>

      <Card style={logicalStyle(styles.card)}>
        <SectionTitle>{tx('لغة ملف PDF')}</SectionTitle>
        <View style={logicalStyle(styles.choiceGrid)}>
          <Choice label={tx('العربية')} selected={reportLanguage === 'ar'} onPress={() => setReportLanguage('ar')} testID="report-language-ar" />
          <Choice label="English" selected={reportLanguage === 'en'} onPress={() => setReportLanguage('en')} testID="report-language-en" />
        </View>
      </Card>

      <Card style={logicalStyle(styles.card)}>
        <SectionTitle>{tx('معاينة المحتوى')}</SectionTitle>
        <View style={logicalStyle(styles.previewRow)}>
          <Text style={logicalStyle([styles.previewValue, { color: colors.foreground }])}>{report?.loggedDays ?? '—'}</Text>
          <Text style={logicalStyle([styles.previewLabel, { color: colors.mutedForeground }])}>{tx('أيام مسجلة')}</Text>
        </View>
        <View style={logicalStyle(styles.previewRow)}>
          <Text style={logicalStyle([styles.previewValue, { color: colors.foreground }])}>{report?.completedWorkouts ?? '—'}</Text>
          <Text style={logicalStyle([styles.previewLabel, { color: colors.mutedForeground }])}>{tx('تمارين مكتملة')}</Text>
        </View>
        <View style={logicalStyle(styles.previewRow)}>
          <Text style={logicalStyle([styles.previewValue, { color: colors.foreground }])}>
            {report?.estimatedWorkoutCalories === null || report?.estimatedWorkoutCalories === undefined ? '—' : `~${report.estimatedWorkoutCalories}`}
          </Text>
          <Text style={logicalStyle([styles.previewLabel, { color: colors.mutedForeground }])}>{tx('سعرة تمرين تقريبية')}</Text>
        </View>
        <Text style={logicalStyle([styles.note, { color: colors.mutedForeground }])}>
          {tx('يتضمن التقرير السعرات والماكروز اليومية ومتوسط الأيام المسجلة وتغير أوزان التمارين وتقديرًا تقريبيًا لحرقها وملخص الوزن. تقدير التمرين لا يُضاف إلى هدف الأكل. لا يتضمن بريدك أو رقم هاتفك.')}
        </Text>
      </Card>

      {Platform.OS === 'web' ? (
        <Text style={logicalStyle([styles.note, { color: colors.mutedForeground }])}>
          {tx('في المتصفح استخدم «حفظ كـ PDF» من نافذة الطباعة؛ على الجوال تظهر لك قائمة المشاركة.')}
        </Text>
      ) : null}
      {error ? <Text accessibilityLiveRegion="polite" style={logicalStyle([styles.error, { color: colors.destructive }])}>{error}</Text> : null}
      <ActionButton
        title={tx('تصدير وإرسال للمدرب')}
        icon={<Feather name="share-2" size={18} color={colors.primaryForeground} />}
        onPress={() => void generate()}
        disabled={!ready || busy || !report}
        loading={busy}
        testID="export-progress-report"
      />
    </Page>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row-reverse', alignItems: 'flex-start', gap: 10 },
  back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  headerCopy: { flex: 1, alignItems: 'flex-end', gap: 5 },
  title: { fontSize: 23, lineHeight: 31, fontWeight: '900', textAlign: 'right' },
  subtitle: { fontSize: 12, lineHeight: 19, textAlign: 'right' },
  card: { gap: 12 },
  choiceGrid: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 },
  choice: { minHeight: 39, minWidth: '18%', flexGrow: 1, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: 12, paddingHorizontal: 10 },
  choiceText: { fontSize: 12, fontWeight: '700', textAlign: 'center' },
  dateRow: { flexDirection: 'row-reverse', gap: 10 },
  dateField: { flex: 1 },
  previewRow: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', minHeight: 32 },
  previewValue: { fontSize: 16, fontWeight: '800' },
  previewLabel: { fontSize: 12 },
  note: { fontSize: 11, lineHeight: 18, textAlign: 'right' },
  error: { fontSize: 12, lineHeight: 18, textAlign: 'right' },
});
