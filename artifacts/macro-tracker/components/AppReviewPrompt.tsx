'use no memo';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { useCreateAppFeedback } from '@workspace/api-client-react';
import * as StoreReview from 'expo-store-review';
import React, { useEffect, useMemo, useState } from 'react';
import { Linking, Platform, Pressable, StyleSheet, View } from 'react-native';
import { AppText as Text, AppTextInput } from '@/components/AppTypography';
import { Card } from '@/components/MacroUI';
import { useColors } from '@/hooks/useColors';
import { tx, useUiLanguage, logicalStyle } from '@/lib/i18n';
import {
  appleAppStoreUrl,
  finishAppReviewPrompt,
  postponeAppReviewPrompt,
  shouldShowAppReviewPrompt,
  type AppReviewState,
} from '@/lib/app-review-policy';
import type { DiaryEntry } from '@/context/MacroContext';

const STORAGE_KEY = '@macroza/app-review-prompt-v1';

function parseState(raw: string | null): AppReviewState | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<AppReviewState>;
    if (
      typeof value.firstSeenAt !== 'number'
      || !Number.isFinite(value.firstSeenAt)
      || (value.status !== 'pending' && value.status !== 'completed')
      || typeof value.snoozedOnce !== 'boolean'
      || (value.remindAt !== null && (typeof value.remindAt !== 'number' || !Number.isFinite(value.remindAt)))
    ) return null;
    return value as AppReviewState;
  } catch {
    return null;
  }
}

export function AppReviewPrompt({ entries, ready }: {
  entries: DiaryEntry[];
  ready: boolean;
}) {
  useUiLanguage();
  const colors = useColors();
  const [state, setState] = useState<AppReviewState | null>(null);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [message, setMessage] = useState('');
  const [now, setNow] = useState(Date.now());
  const submitFeedback = useCreateAppFeedback();

  const distinctMeals = useMemo(
    () => new Set(entries.map((entry) => `${entry.date}::${entry.meal.trim()}`).filter((key) => !key.endsWith('::'))).size,
    [entries],
  );

  useEffect(() => {
    let active = true;
    void AsyncStorage.getItem(STORAGE_KEY).then((raw) => {
      if (!active) return;
      const saved = parseState(raw);
      if (saved) {
        setState(saved);
        return;
      }
      const firstSeenAt = Date.now();
      const initial: AppReviewState = { firstSeenAt, status: 'pending', remindAt: null, snoozedOnce: false };
      setState(initial);
      void AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
    }).catch(() => {
      if (active) setMessage(tx('تعذر حفظ تفضيل التقييم على هذا الجهاز.'));
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60 * 60 * 1000);
    return () => clearInterval(timer);
  }, []);

  if (Platform.OS === 'web' || !ready || !state || !shouldShowAppReviewPrompt(state, distinctMeals, now)) return null;

  const saveState = async (next: AppReviewState) => {
    setState(next);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  };

  const requestReview = async () => {
    try {
      const url = Platform.OS === 'ios'
        ? appleAppStoreUrl(process.env.EXPO_PUBLIC_APP_STORE_URL)
        : StoreReview.storeUrl();
      if (url) {
        await Linking.openURL(url);
      } else {
        setMessage(Platform.OS === 'ios'
          ? tx('رابط تقييم التطبيق في Apple App Store غير مهيأ لهذه النسخة.')
          : tx('صفحة التطبيق في المتجر غير متاحة في هذه النسخة.'));
        return;
      }
      await saveState(finishAppReviewPrompt(state));
    } catch {
      setMessage(tx('تعذر فتح صفحة المتجر الآن. يمكنك المحاولة لاحقًا.'));
    }
  };

  const openFeedback = () => {
    const platform = Platform.OS;
    if (!feedback.trim() || (platform !== 'ios' && platform !== 'android')) return;
    submitFeedback.mutate({
      data: {
        message: feedback.trim(),
        platform,
        appVersion: Constants.expoConfig?.version ?? 'unknown',
      },
    }, {
      onSuccess: () => {
        void saveState(finishAppReviewPrompt(state));
        setFeedback('');
        setFeedbackOpen(false);
            setMessage(tx('حُفظت ملاحظتك في قاعدة البيانات لمراجعتها.'));
      },
      onError: () => setMessage(tx('تعذر إرسال الملاحظة الآن. احتفظ بنصها وحاول مرة أخرى.')),
    });
  };

  const postpone = async () => {
    await saveState(postponeAppReviewPrompt(state, Date.now()));
    setFeedbackOpen(false);
  };

  const dismiss = async () => {
    await saveState(finishAppReviewPrompt(state));
    setFeedbackOpen(false);
  };

  return (
    <Card style={logicalStyle([styles.card, { borderColor: colors.border }])}>
      <Text style={logicalStyle([styles.title, { color: colors.foreground }])}>{tx('هل أعجبك تطبيق ماكروز؟')}</Text>
      <Text style={logicalStyle([styles.body, { color: colors.mutedForeground }])}>
        {feedbackOpen
          ? tx('تُحفظ ملاحظتك مباشرة في قاعدة البيانات لمراجعتها، ولا تُرسل عبر البريد.')
          : tx('يسعدنا تقييمك أو ملاحظتك، وخذ راحتك في الاختيار.')}
      </Text>
      {feedbackOpen ? (
        <View style={logicalStyle(styles.feedbackPanel)}>
          <Text style={logicalStyle([styles.privacy, { color: colors.mutedForeground }])}>
            {tx('سنحفظ نص الملاحظة ونوع الجهاز ونسخة التطبيق وتاريخ الإرسال فقط. لا نرسل سجل الوجبات أو بيانات حسابك.')}
          </Text>
          <AppTextInput
            value={feedback}
            onChangeText={setFeedback}
            placeholder={tx('اكتب اقتراحك أو المشكلة')}
            placeholderTextColor={colors.mutedForeground}
            accessibilityLabel={tx('ملاحظتك لفريق الدعم')}
            multiline
            maxLength={1200}
            textAlignVertical="top"
            style={logicalStyle([styles.input, { color: colors.foreground, borderColor: colors.input, backgroundColor: colors.background }])}
            testID="app-review-feedback"
          />
          <Pressable
            accessibilityRole="button"
            disabled={!feedback.trim() || submitFeedback.isPending}
            onPress={openFeedback}
            style={logicalStyle([styles.primaryButton, { backgroundColor: colors.primary, opacity: !feedback.trim() || submitFeedback.isPending ? 0.5 : 1 }])}
            testID="send-app-review-feedback"
          >
            <Text style={logicalStyle([styles.primaryButtonText, { color: colors.primaryForeground }])}>
              {submitFeedback.isPending ? tx('جارٍ إرسال الملاحظة…') : tx('إرسال الملاحظة')}
            </Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => setFeedbackOpen(false)} style={logicalStyle(styles.textButton)}>
            <Text style={logicalStyle([styles.textButtonLabel, { color: colors.mutedForeground }])}>{tx('رجوع')}</Text>
          </Pressable>
        </View>
      ) : (
        <View style={logicalStyle(styles.actions)}>
          <Pressable
            accessibilityRole="button"
            onPress={() => void requestReview()}
            style={logicalStyle([styles.primaryButton, { backgroundColor: colors.primary }])}
            testID="request-store-review"
          >
            <Text style={logicalStyle([styles.primaryButtonText, { color: colors.primaryForeground }])}>{tx('نعم، أعجبني!')}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => setFeedbackOpen(true)} style={logicalStyle([styles.secondaryButton, { borderColor: colors.border }])}>
            <Text style={logicalStyle([styles.textButtonLabel, { color: colors.foreground }])}>{tx('عندي ملاحظة')}</Text>
          </Pressable>
          {!state.snoozedOnce ? (
            <Pressable accessibilityRole="button" onPress={() => void postpone()} style={logicalStyle(styles.textButton)}>
              <Text style={logicalStyle([styles.textButtonLabel, { color: colors.mutedForeground }])}>{tx('لاحقًا')}</Text>
            </Pressable>
          ) : null}
          <Pressable accessibilityRole="button" onPress={() => void dismiss()} style={logicalStyle(styles.textButton)} testID="dismiss-app-review">
            <Text style={logicalStyle([styles.textButtonLabel, { color: colors.mutedForeground }])}>{tx('لا تذكرني مرة أخرى')}</Text>
          </Pressable>
        </View>
      )}
      {message ? <Text accessibilityLiveRegion="polite" style={logicalStyle([styles.message, { color: colors.mutedForeground }])}>{message}</Text> : null}
      {!feedbackOpen ? (
        <Text style={logicalStyle([styles.privacy, { color: colors.mutedForeground }])}>
          {tx('لا نرسل سجل الوجبات أو بيانات الحساب مع التقييم.')}
        </Text>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: 9 },
  title: { fontSize: 16, fontWeight: '800', textAlign: 'right' },
  body: { fontSize: 12, lineHeight: 19, textAlign: 'right' },
  actions: { gap: 8 },
  feedbackPanel: { gap: 8 },
  input: { minHeight: 100, borderWidth: 1, borderRadius: 13, padding: 11, fontSize: 14, lineHeight: 21 },
  primaryButton: { minHeight: 44, borderRadius: 13, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  primaryButtonText: { fontSize: 13, fontWeight: '800', textAlign: 'center' },
  secondaryButton: { minHeight: 42, borderRadius: 13, borderWidth: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  textButton: { minHeight: 36, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 },
  textButtonLabel: { fontSize: 12, fontWeight: '700', textAlign: 'center' },
  message: { fontSize: 11, textAlign: 'right' },
  privacy: { fontSize: 10, textAlign: 'right' },
});
