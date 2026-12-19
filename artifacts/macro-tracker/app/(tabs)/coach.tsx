'use no memo';
import { tx, useUiLanguage, uiLocale, logicalStyle } from '@/lib/i18n';
import { Feather } from '@/components/SafeFeather';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fetch as expoFetch } from 'expo/fetch';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useRef, useState } from 'react';
import { router } from 'expo-router';
import { AppText as Text } from '@/components/AppTypography';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Keyboard,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '@/hooks/useColors';
import { usePrivateOwner } from '@/hooks/usePrivateOwner';
import { useAuth } from '@clerk/expo';
import { useMacro, todayKey } from '@/context/MacroContext';
import { getLibraryExercise } from '@/lib/exercise-library';
import {
  buildWeeklyReviewData,
  hasWeeklyReviewBehaviorData,
  makeWeeklyReviewPrompt,
  parseCardioMinutesInput,
  withSelfReportedCardioMinutes,
  type WeeklyReviewData,
} from '@/lib/weekly-review';

type CoachMessage = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
};
type ApiMessage = Pick<CoachMessage, 'role' | 'content'>;
type WeeklyReviewDraft = { review: WeeklyReviewData; preview: string; ownerKey: string };

const CONSENT_KEY = 'macro-coach-consent-v1';
const HISTORY_KEY = 'macro-coach-history-v1';
let messageCounter = 0;

function makeId() {
  messageCounter += 1;
  return `coach-${Date.now()}-${messageCounter}-${Math.random().toString(36).slice(2, 8)}`;
}

async function streamReply(
  messages: ApiMessage[],
  onChunk: (content: string) => void,
  signal: AbortSignal,
  token: string | null,
): Promise<void> {
  const domain = process.env.EXPO_PUBLIC_DOMAIN;
  if (!domain) throw new Error(tx('تعذر الاتصال بالخادم. أعد فتح التطبيق وحاول مرة أخرى.'));

  const response = await expoFetch(`https://${domain}/api/openai/coach`, {
    method: 'POST',
    signal,
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ messages }),
  });

  if (!response.ok) {
    let message = tx('المستشار غير متاح الآن. حاول مرة أخرى.');
    try {
      const data = (await response.json()) as { error?: string };
      if (data.error) message = data.error;
    } catch {
      // Keep the safe, user-facing fallback.
    }
    throw new Error(message);
  }

  const reader = response.body?.getReader();
  if (!reader) throw new Error(tx('لم يصل رد من المستشار. حاول مرة أخرى.'));

  const decoder = new TextDecoder();
  let buffer = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      if (!line.startsWith('data: ')) continue;
      const data = line.slice(6).trim();
      if (!data || data === '[DONE]') continue;
      let event: { content?: string; error?: string };
      try {
        event = JSON.parse(data) as { content?: string; error?: string };
      } catch {
        continue;
      }
      if (event.error) throw new Error(event.error);
      if (event.content) onChunk(event.content);
    }
  }
}

function TypingIndicator() {
  useUiLanguage();
  const colors = useColors();
  return (
    <View style={logicalStyle(styles.typingRow)}>
      <View style={logicalStyle([styles.typingBubble, { backgroundColor: colors.card, borderColor: colors.border }])}>
        <ActivityIndicator size="small" color={colors.primary} />
        <Text style={logicalStyle([styles.typingText, { color: colors.mutedForeground }])}>{tx('يكتب الآن...')}</Text>
      </View>
    </View>
  );
}

export default function CoachScreen() {
  useUiLanguage();
  const { getToken, isLoaded, isSignedIn } = useAuth();
  const owner = usePrivateOwner();
  const CONSENT_KEY = owner.key('macro-coach-consent-v1');
  const HISTORY_KEY = owner.key('macro-coach-history-v1');
  const reviewOwnerKey = owner.key('macro-weekly-review');
  const macro = useMacro();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const inputRef = useRef<TextInput>(null);
  const [messages, setMessages] = useState<CoachMessage[]>([]);
  const [input, setInput] = useState('');
  const [consent, setConsent] = useState(false);
  const [ready, setReady] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [showTyping, setShowTyping] = useState(false);
  const [error, setError] = useState('');
  const [weeklyReviewDraft, setWeeklyReviewDraft] = useState<WeeklyReviewDraft | null>(null);
  const [weeklyReviewInfo, setWeeklyReviewInfo] = useState('');
  const [moderateMinutesInput, setModerateMinutesInput] = useState('');
  const [vigorousMinutesInput, setVigorousMinutesInput] = useState('');

  useEffect(() => {
    setWeeklyReviewDraft(null);
    setWeeklyReviewInfo('');
    setModerateMinutesInput('');
    setVigorousMinutesInput('');
  }, [reviewOwnerKey]);

  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn) {
      setMessages([]);
      setConsent(false);
      setReady(true);
      return;
    }
    let active = true;
    setReady(false);
    Promise.all([AsyncStorage.getItem(CONSENT_KEY), AsyncStorage.getItem(HISTORY_KEY)])
      .then(([savedConsent, savedHistory]) => {
        if (!active) return;
        setConsent(savedConsent === 'accepted');
        if (savedHistory) {
          const parsed = JSON.parse(savedHistory) as CoachMessage[];
          if (Array.isArray(parsed)) setMessages(parsed);
        }
      })
      .catch(() => {
        if (active) setError(tx('تعذر تحميل المحادثة المحفوظة على الجهاز.'));
      })
      .finally(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
    };
  }, [CONSENT_KEY, HISTORY_KEY, isLoaded, isSignedIn]);

  const acceptConsent = async () => {
    if (!isSignedIn || !owner.active()) return;
    try {
      await AsyncStorage.setItem(CONSENT_KEY, 'accepted');
      setConsent(true);
      setError('');
    } catch {
      setError(tx('تعذر حفظ موافقتك على الجهاز. حاول مرة أخرى.'));
    }
  };

  const saveHistory = async (next: CoachMessage[]) => {
    if (!owner.active()) return;
    try {
      await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(next.slice(-40)));
    } catch {
      setError(tx('تعذر حفظ المحادثة على الجهاز.'));
    }
  };

  const send = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if (!isSignedIn || !text || streaming || !consent) return;

    const currentMessages = [...messages];
    const userMessage: CoachMessage = { id: makeId(), role: 'user', content: text };
    const assistantId = makeId();
    const nextMessages = [...currentMessages, userMessage];
    setMessages(nextMessages);
    if (overrideText === undefined) setInput('');
    setError('');
    Keyboard.dismiss();
    setStreaming(true);
    setShowTyping(true);

    const history: ApiMessage[] = [
      ...(overrideText === undefined
        ? currentMessages.slice(-14).map(({ role, content }) => ({ role, content }))
        : []),
      { role: 'user', content: text },
    ];
    while (
      history.length > 1 &&
      history.reduce((total, message) => total + message.content.length, 0) > 11000
    ) {
      history.shift();
    }
    let responseText = '';
    let assistantAdded = false;
    try {
      await streamReply(history, (chunk) => {
        if (!owner.active()) return;
        responseText += chunk;
        if (!assistantAdded) {
          assistantAdded = true;
          setShowTyping(false);
          setMessages((current) => [...current, { id: assistantId, role: 'assistant', content: responseText }]);
        } else {
          setMessages((current) => current.map((message) =>
            message.id === assistantId ? { ...message, content: responseText } : message,
          ));
        }
      }, owner.signal, await getToken());
      if (!responseText) throw new Error(tx('وصل رد فارغ. حاول مرة أخرى.'));
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (err) {
      const message = err instanceof Error ? err.message : tx('تعذر الحصول على رد الآن.');
      setError(message);
    } finally {
      if (!owner.active()) return;
      setShowTyping(false);
      setStreaming(false);
      const finalMessages = assistantAdded
        ? [...nextMessages, { id: assistantId, role: 'assistant' as const, content: responseText }]
        : nextMessages;
      setMessages(finalMessages);
      await saveHistory(finalMessages);
    }
  };

  const prepareWeeklyReview = () => {
    if (!macro.ready) return;
    const review = buildWeeklyReviewData({
      today: todayKey(),
      entries: macro.entries,
      goals: macro.goals,
      weightLogs: macro.weightLogs,
      workoutSessions: macro.workoutSessions,
      profile: macro.personalProfile
        ? { age: macro.personalProfile.age, goal: macro.personalProfile.goal }
        : null,
      isCardioExercise: (libraryId) => getLibraryExercise(libraryId)?.muscle === 'cardio',
    });
    if (!hasWeeklyReviewBehaviorData(review)) {
      setWeeklyReviewDraft(null);
      setModerateMinutesInput('');
      setVigorousMinutesInput('');
      setWeeklyReviewInfo(tx('لا توجد سجلات كافية للأيام السبعة المكتملة. سجّل بعض الوجبات أو الوزن أو جلسات التمرين أولًا.'));
      return;
    }
    setModerateMinutesInput('');
    setVigorousMinutesInput('');
    const formatNumber = (value: number) => value.toLocaleString(uiLocale(), { maximumFractionDigits: 1 });
    const foodPreview = review.logging.foodAveragesOnLoggedDays
      ? tx(
          'الطعام: متوسط {0} سعرة على {1} أيام مسجلة؛ استُبعدت {2} قيمة منخفضة الثقة.',
          formatNumber(review.logging.foodAveragesOnLoggedDays.calories),
          review.logging.foodDaysWithUsableNutrition,
          review.logging.foodConfidenceCounts.low,
        )
      : tx('الطعام: لا توجد قيم تغذية موثوقة كافية للمقارنة.');
    const weightPreview = review.weight.readings >= 2
      ? tx(
          'الوزن: {0} قراءات، والتغير المسجل {1}{2} كغ.',
          review.weight.readings,
          review.weight.recordedChangeKg !== null && review.weight.recordedChangeKg > 0 ? '+' : '',
          formatNumber(review.weight.recordedChangeKg ?? 0),
        )
      : tx('الوزن: {0} قراءة؛ لا تكفي لمقارنة الاتجاه.', review.weight.readings);
    const trainingPreview = tx(
      'التمرين: {0} جلسات مكتملة في {1} أيام؛ تمارين الكارديو الموسومة في {2} جلسات دون مدة مسجلة.',
      review.training.completedSessions,
      review.training.trainingDays,
      review.training.sessionsWithCatalogCardio,
    );
    setWeeklyReviewInfo('');
    setWeeklyReviewDraft({
      review,
      preview: [foodPreview, weightPreview, trainingPreview].join('\n'),
      ownerKey: reviewOwnerKey,
    });
  };

  const sendWeeklyReview = () => {
    if (!weeklyReviewDraft || streaming) return;
    if (weeklyReviewDraft.ownerKey !== reviewOwnerKey || !owner.active()) {
      setWeeklyReviewDraft(null);
      setWeeklyReviewInfo(tx('تغيّر الحساب؛ أنشئ مراجعة جديدة للحساب الحالي.'));
      return;
    }
    const moderateMinutes = parseCardioMinutesInput(moderateMinutesInput);
    const vigorousMinutes = parseCardioMinutesInput(vigorousMinutesInput);
    if (moderateMinutes === 'invalid' || vigorousMinutes === 'invalid') {
      setWeeklyReviewInfo(tx('أدخل دقائق صحيحة من 0 إلى 1000، أو اترك الحقلين فارغين إذا لم تكن متأكدًا.'));
      return;
    }
    if ((moderateMinutes === null) !== (vigorousMinutes === null)) {
      setWeeklyReviewInfo(tx('أدخل الدقائق للنوعين، واكتب 0 إذا لم تمارس أحدهما، أو اتركهما فارغين إذا لم تكن متأكدًا.'));
      return;
    }
    const review = withSelfReportedCardioMinutes(weeklyReviewDraft.review, moderateMinutes, vigorousMinutes);
    const prompt = makeWeeklyReviewPrompt(review, uiLocale() === 'ar-SA' ? 'ar' : 'en');
    setWeeklyReviewDraft(null);
    setWeeklyReviewInfo('');
    setModerateMinutesInput('');
    setVigorousMinutesInput('');
    void send(prompt);
  };

  const cancelWeeklyReview = () => {
    setWeeklyReviewDraft(null);
    setWeeklyReviewInfo('');
    setModerateMinutesInput('');
    setVigorousMinutesInput('');
  };

  const clearConversation = () => {
    Alert.alert(tx('مسح المحادثة؟'), tx('سيُحذف سجل المحادثة المحفوظ على هذا الجهاز.'), [
      { text: tx('إلغاء'), style: 'cancel' },
      {
        text: tx('مسح'),
        style: 'destructive',
        onPress: () => {
          setMessages([]);
          setError('');
          void saveHistory([]);
        },
      },
    ]);
  };

  const revokeConsent = () => {
    Alert.alert(
      tx('إيقاف المستشار؟'),
      tx('سيتم إيقاف الإرسال إلى المستشار ومسح المحادثة المحفوظة على هذا الجهاز.'),
      [
        { text: tx('إلغاء'), style: 'cancel' },
        {
          text: tx('إيقاف ومسح'),
          style: 'destructive',
          onPress: () => {
            setConsent(false);
            setMessages([]);
            setError('');
            void AsyncStorage.multiRemove([CONSENT_KEY, HISTORY_KEY]);
          },
        },
      ],
    );
  };

  const renderMessage = ({ item }: { item: CoachMessage }) => {
    const mine = item.role === 'user';
    return (
      <View style={logicalStyle([styles.messageRow, mine ? styles.userRow : styles.assistantRow])}>
        <View
          style={logicalStyle([
            styles.messageBubble,
            mine
              ? { backgroundColor: colors.primary, borderBottomRightRadius: 6 }
              : { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderBottomLeftRadius: 6 },
          ])}
        >
          <Text
            style={logicalStyle([
              styles.messageText,
              { color: mine ? colors.primaryForeground : colors.foreground },
            ])}
          >
            {item.content}
          </Text>
        </View>
      </View>
    );
  };

  if (isLoaded && isSignedIn === false) {
    return (
      <View style={logicalStyle([styles.consentScreen, { backgroundColor: colors.background, paddingTop: insets.top + 16 }])}>
        <View style={logicalStyle(styles.coachHeader)}>
          <View style={logicalStyle([styles.coachIcon, { backgroundColor: colors.accent }])}>
            <Feather name="message-circle" size={22} color={colors.accentForeground} />
          </View>
          <Text style={logicalStyle([styles.coachTitle, { color: colors.foreground }])}>{tx('مستشارك الذكي')}</Text>
          <Text style={logicalStyle([styles.coachSubtitle, { color: colors.mutedForeground }])}>
            {tx('مساحة للأسئلة العامة عن الأكل والعادات الصحية')}
          </Text>
        </View>
        <View style={logicalStyle([styles.guestCoachCard, { backgroundColor: colors.card, borderColor: colors.border }])}>
          <Feather name="user-plus" size={25} color={colors.primary} />
          <Text style={logicalStyle([styles.guestCoachTitle, { color: colors.foreground }])}>
            {tx('مدربك الذكي')}
          </Text>
          <Text style={logicalStyle([styles.guestCoachBody, { color: colors.mutedForeground }])}>
            {tx('مدربك الذكي جاهز يرتّب لك خطتك — أنشئ حسابًا مجانيًا للبدء')}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/sign-up')}
            style={logicalStyle(({ pressed }) => [
              styles.guestCoachButton,
              { backgroundColor: colors.primary, opacity: pressed ? 0.82 : 1 },
            ])}
            testID="guest-coach-signup"
          >
            <Text style={logicalStyle([styles.guestCoachButtonText, { color: colors.primaryForeground }])}>
              {tx('إنشاء حساب مجاني')}
            </Text>
            <Feather name="arrow-left" size={17} color={colors.primaryForeground} />
          </Pressable>
        </View>
      </View>
    );
  }

  if (!ready) {
    return (
      <View style={logicalStyle([styles.loadingScreen, { backgroundColor: colors.background }])}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (!consent) {
    return (
      <View style={logicalStyle([styles.consentScreen, { backgroundColor: colors.background, paddingTop: insets.top + 16 }])}>
        <View style={logicalStyle(styles.coachHeader)}>
          <View style={logicalStyle([styles.coachIcon, { backgroundColor: colors.accent }])}>
            <Feather name="message-circle" size={22} color={colors.accentForeground} />
          </View>
          <Text style={logicalStyle([styles.coachTitle, { color: colors.foreground }])}>{tx('مستشارك الذكي')}</Text>
          <Text style={logicalStyle([styles.coachSubtitle, { color: colors.mutedForeground }])}>
            {tx('مساحة للأسئلة العامة عن الأكل والعادات الصحية')}</Text>
        </View>
        <View style={logicalStyle([styles.consentCard, { backgroundColor: colors.card, borderColor: colors.border }])}>
          <View style={logicalStyle(styles.consentHeading)}>
            <Feather name="shield" size={18} color={colors.primary} />
            <Text style={logicalStyle([styles.consentTitle, { color: colors.foreground }])}>{tx('قبل أن تبدأ')}</Text>
          </View>
          <Text style={logicalStyle([styles.consentText, { color: colors.mutedForeground }])}>
            {tx('يستخدم المستشار نص سؤالك وسياق المحادثة عبر OpenAI من خلال Replit لإعداد الرد. لا تُرسل بيانات الوزن أو الوجبات أو المقاسات تلقائيًا. ملخص الأسبوع يحتاج تأكيدًا منفصلًا ولا يتضمن أسماء أطعمة أو صورًا. قد يستخدم المستشار رصيد AI.')}</Text>
          <View style={logicalStyle([styles.consentDivider, { backgroundColor: colors.border }])} />
          <Text style={logicalStyle([styles.consentText, { color: colors.mutedForeground }])}>
            {tx('هذا المستشار للمعلومات العامة وليس للتشخيص أو الطوارئ. استشر مختصًا صحيًا بشأن حالتك الشخصية، ولا تشارك معلومات لا ترغب بإرسالها.')}</Text>
          <Pressable
            onPress={acceptConsent}
            testID="accept-ai-consent"
            style={logicalStyle(({ pressed }) => [styles.consentButton, { backgroundColor: colors.primary, opacity: pressed ? 0.82 : 1 }])}
          >
            <Feather name="arrow-left" size={17} color={colors.primaryForeground} />
            <Text style={logicalStyle([styles.consentButtonText, { color: colors.primaryForeground }])}>{tx('أفهم وأبدأ')}</Text>
          </Pressable>
        </View>
        <View style={logicalStyle(styles.localPrivacy)}>
          <Feather name="lock" size={14} color={colors.accentForeground} />
          <Text style={logicalStyle([styles.localPrivacyText, { color: colors.mutedForeground }])}>
            {tx('المحادثة تُحفظ على هذا الجهاز فقط. يمكنك مسحها أو إيقاف المستشار لاحقًا.')}</Text>
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={logicalStyle([styles.chatScreen, { backgroundColor: colors.background, paddingTop: insets.top + 8 }])}
      behavior="padding"
      keyboardVerticalOffset={0}
    >
      <View style={logicalStyle(styles.chatHeader)}>
        <View style={logicalStyle(styles.headerActions)}>
          <Pressable onPress={revokeConsent} disabled={streaming} style={logicalStyle([styles.headerButton, streaming && styles.disabledButton])} accessibilityLabel={tx('إيقاف المستشار')} testID="revoke-ai-consent">
            <Feather name="shield-off" size={17} color={colors.mutedForeground} />
          </Pressable>
          <Pressable onPress={clearConversation} disabled={streaming} style={logicalStyle([styles.headerButton, streaming && styles.disabledButton])} accessibilityLabel={tx('مسح المحادثة')} testID="clear-coach-chat">
            <Feather name="trash-2" size={17} color={colors.mutedForeground} />
          </Pressable>
        </View>
        <View style={logicalStyle(styles.headerTitleGroup)}>
          <View style={logicalStyle([styles.onlineDot, { backgroundColor: colors.protein }])} />
          <View style={logicalStyle(styles.headerTextGroup)}>
            <Text style={logicalStyle([styles.chatTitle, { color: colors.foreground }])}>{tx('مستشارك الذكي')}</Text>
            <Text style={logicalStyle([styles.chatSubtitle, { color: colors.mutedForeground }])}>{tx('إرشادات عامة وآمنة')}</Text>
          </View>
        </View>
      </View>

      {weeklyReviewDraft ? (
        <View style={logicalStyle([styles.weeklyReviewConfirm, { backgroundColor: colors.secondary, borderColor: colors.border }])}>
          <Text style={logicalStyle([styles.weeklyReviewConfirmTitle, { color: colors.foreground }])}>
            {tx('إرسال ملخص الأسبوع؟')}</Text>
          <Text style={logicalStyle([styles.weeklyReviewConfirmText, { color: colors.mutedForeground }])}>
            {tx('يتضمن الملخص أرقام الأسبوع وأهدافك المسجلة والفئة العمرية العامة عند توفرها. لا يتضمن أسماء أطعمة أو صورًا. دقائق الكارديو التي تدخلها قد تُرسل؛ لا تُضاف لسجل التمرين وقد تظهر في سجل المحادثة على جهازك.')}</Text>
          <Text style={logicalStyle([styles.weeklyReviewPreview, { color: colors.foreground }])}>
            {weeklyReviewDraft.preview}</Text>
          <View style={logicalStyle(styles.cardioMinuteInputs)}>
            <View style={logicalStyle(styles.cardioMinuteField)}>
              <Text style={logicalStyle([styles.cardioMinuteLabel, { color: colors.foreground }])}>
                {tx('كارديو متوسط · دقائق')}</Text>
              <TextInput
                value={moderateMinutesInput}
                onChangeText={setModerateMinutesInput}
                keyboardType="number-pad"
                maxLength={4}
                placeholder="0"
                placeholderTextColor={colors.mutedForeground}
                accessibilityLabel={tx('دقائق الكارديو المتوسط')}
                testID="weekly-moderate-cardio-minutes"
                style={logicalStyle([styles.cardioMinuteInput, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border }])}
              />
            </View>
            <View style={logicalStyle(styles.cardioMinuteField)}>
              <Text style={logicalStyle([styles.cardioMinuteLabel, { color: colors.foreground }])}>
                {tx('كارديو قوي · دقائق')}</Text>
              <TextInput
                value={vigorousMinutesInput}
                onChangeText={setVigorousMinutesInput}
                keyboardType="number-pad"
                maxLength={4}
                placeholder="0"
                placeholderTextColor={colors.mutedForeground}
                accessibilityLabel={tx('دقائق الكارديو القوي')}
                testID="weekly-vigorous-cardio-minutes"
                style={logicalStyle([styles.cardioMinuteInput, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border }])}
              />
            </View>
          </View>
          <Text style={logicalStyle([styles.cardioMinuteHint, { color: colors.mutedForeground }])}>
            {tx('أدخل مجموع الدقائق للأسبوع كاملًا، واكتب 0 إذا لم تمارس أحد النوعين. اترك الحقلين فارغين إذا لم تكن متأكدًا؛ ستظهر في المحادثة المحفوظة على جهازك فقط.')}</Text>
          {weeklyReviewInfo ? (
            <Text style={logicalStyle([styles.cardioMinuteHint, { color: colors.destructive }])}>
              {weeklyReviewInfo}</Text>
          ) : null}
          <View style={logicalStyle(styles.weeklyReviewActions)}>
            <Pressable
              accessibilityRole="button"
              onPress={() => void sendWeeklyReview()}
              disabled={streaming}
              style={logicalStyle([styles.weeklyReviewSend, { backgroundColor: colors.primary, opacity: streaming ? 0.5 : 1 }])}
              testID="confirm-weekly-review"
            >
              <Feather name="send" size={15} color={colors.primaryForeground} />
              <Text style={logicalStyle([styles.weeklyReviewSendText, { color: colors.primaryForeground }])}>
                {tx('أرسل الملخص وحلّله')}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={cancelWeeklyReview}
              disabled={streaming}
              style={logicalStyle([styles.weeklyReviewCancel, { borderColor: colors.border }])}
              testID="cancel-weekly-review"
            >
              <Text style={logicalStyle([styles.weeklyReviewCancelText, { color: colors.foreground }])}>
                {tx('إلغاء')}</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <View style={logicalStyle(styles.weeklyReviewWrap)}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tx('حلّل سجلات الأسبوع')}
            onPress={prepareWeeklyReview}
            disabled={streaming || !macro.ready}
            style={logicalStyle(({ pressed }) => [
              styles.weeklyReviewButton,
              { backgroundColor: colors.secondary, borderColor: colors.border, opacity: streaming || !macro.ready ? 0.5 : pressed ? 0.75 : 1 },
            ])}
            testID="prepare-weekly-review"
          >
            <Feather name="activity" size={16} color={colors.primary} />
            <Text style={logicalStyle([styles.weeklyReviewButtonText, { color: colors.foreground }])}>
              {tx('راجع أسبوعي بالذكاء الاصطناعي')}</Text>
            <Feather name="chevron-down" size={15} color={colors.mutedForeground} />
          </Pressable>
          <Text style={logicalStyle([styles.weeklyReviewHint, { color: colors.mutedForeground }])}>
            {weeklyReviewInfo || tx('ملخص رقمي بعد تأكيدك؛ لا أسماء أطعمة أو صور. مدة الكارديو غير مسجلة في التطبيق.')}</Text>
        </View>
      )}

      {error ? (
        <View style={logicalStyle([styles.errorBanner, { backgroundColor: colors.secondary }])}>
          <Text style={logicalStyle([styles.errorText, { color: colors.secondaryForeground }])}>{error}</Text>
          <Pressable onPress={() => setError('')} accessibilityLabel={tx('إخفاء الخطأ')}>
            <Feather name="x" size={16} color={colors.secondaryForeground} />
          </Pressable>
        </View>
      ) : null}

      <FlatList
        data={[...messages].reverse()}
        keyExtractor={(item) => item.id}
        renderItem={renderMessage}
        inverted={messages.length > 0}
        ListHeaderComponent={showTyping ? <TypingIndicator /> : null}
        ListEmptyComponent={
          <View style={logicalStyle(styles.emptyChat)}>
            <View style={logicalStyle([styles.coachIcon, { backgroundColor: colors.accent }])}>
              <Feather name="help-circle" size={22} color={colors.accentForeground} />
            </View>
            <Text style={logicalStyle([styles.emptyTitle, { color: colors.foreground }])}>{tx('ما الذي يشغلك؟')}</Text>
            <Text style={logicalStyle([styles.emptyCopy, { color: colors.mutedForeground }])}>
              {tx('اسأل عن الوجبات، قراءة الملصقات الغذائية، أو عادات تساعدك على الاستمرار.')}</Text>
            <Text style={logicalStyle([styles.suggestion, { color: colors.primary }])}>{tx('مثال: كيف أزيد البروتين في وجبتي؟')}</Text>
          </View>
        }
        contentContainerStyle={[
          styles.messageList,
          messages.length === 0 && styles.emptyList,
        ]}
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      />

      <View style={logicalStyle([styles.composerArea, { borderTopColor: colors.border, paddingBottom: Math.max(insets.bottom, 12) + 78 }])}>
        <View style={logicalStyle([styles.composer, { backgroundColor: colors.card, borderColor: colors.border }])}>
          <Pressable
            onPress={() => void send()}
            disabled={!input.trim() || streaming}
            accessibilityLabel={tx('إرسال السؤال')}
            testID="send-coach-message"
            style={logicalStyle(({ pressed }) => [
              styles.sendButton,
              { backgroundColor: colors.primary, opacity: !input.trim() || streaming ? 0.45 : pressed ? 0.78 : 1 },
            ])}
          >
            {streaming ? (
              <ActivityIndicator size="small" color={colors.primaryForeground} />
            ) : (
              <Feather name="arrow-up" size={19} color={colors.primaryForeground} />
            )}
          </Pressable>
          <TextInput
            ref={inputRef}
            value={input}
            onChangeText={setInput}
            placeholder={tx('اكتب سؤالك هنا...')}
            placeholderTextColor={colors.mutedForeground}
            multiline
            maxLength={2500}
            blurOnSubmit={false}
            editable={!streaming}
            returnKeyType="send"
            onSubmitEditing={() => void send()}
            testID="coach-input"
            style={logicalStyle([styles.composerInput, { color: colors.foreground }])}
          />
        </View>
        <Text style={logicalStyle([styles.composerDisclaimer, { color: colors.mutedForeground }])}>
          {tx('مشاركة الرسائل مفعّلة بموافقتك. لا تكتب معلومات تعريفية أو طبية حساسة.')}</Text>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  loadingScreen: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  consentScreen: { flex: 1, paddingHorizontal: 20, justifyContent: 'center', gap: 20 },
  guestCoachCard: { alignItems: 'center', gap: 14, borderRadius: 23, padding: 22, borderWidth: 1 },
  guestCoachTitle: { fontSize: 19, fontWeight: '800', textAlign: 'center', writingDirection: 'rtl' },
  guestCoachBody: { fontSize: 14, lineHeight: 23, textAlign: 'center', writingDirection: 'rtl' },
  guestCoachButton: { width: '100%', minHeight: 50, borderRadius: 15, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 9, marginTop: 3 },
  guestCoachButtonText: { fontSize: 14, fontWeight: '800' },
  coachHeader: { alignItems: 'center', gap: 8 },
  coachIcon: { width: 58, height: 58, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  coachTitle: { fontSize: 24, fontWeight: '800', textAlign: 'center' },
  coachSubtitle: { fontSize: 13, textAlign: 'center', writingDirection: 'rtl' },
  consentCard: { borderRadius: 23, padding: 18, borderWidth: 1, gap: 12 },
  consentHeading: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8 },
  consentTitle: { fontSize: 15, fontWeight: '800' },
  consentText: { fontSize: 12, lineHeight: 21, textAlign: 'right', writingDirection: 'rtl' },
  consentDivider: { height: 1 },
  consentButton: { minHeight: 48, borderRadius: 15, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 9, marginTop: 2 },
  consentButtonText: { fontSize: 14, fontWeight: '800' },
  localPrivacy: { flexDirection: 'row-reverse', justifyContent: 'center', alignItems: 'center', gap: 7, paddingHorizontal: 8 },
  localPrivacyText: { fontSize: 10, textAlign: 'center', writingDirection: 'rtl', flexShrink: 1 },
  chatScreen: { flex: 1 },
  chatHeader: { minHeight: 62, paddingHorizontal: 18, paddingBottom: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  weeklyReviewWrap: { paddingHorizontal: 16, paddingBottom: 8, gap: 5 },
  weeklyReviewButton: { minHeight: 42, borderRadius: 14, borderWidth: 1, paddingHorizontal: 12, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 8 },
  weeklyReviewButtonText: { fontSize: 12, fontWeight: '800' },
  weeklyReviewHint: { fontSize: 10, lineHeight: 16, textAlign: 'right', paddingHorizontal: 4 },
  weeklyReviewConfirm: { marginHorizontal: 14, marginBottom: 8, padding: 12, borderRadius: 16, borderWidth: 1, gap: 8 },
  weeklyReviewConfirmTitle: { fontSize: 13, textAlign: 'right', fontWeight: '800' },
  weeklyReviewConfirmText: { fontSize: 11, lineHeight: 18, textAlign: 'right' },
  weeklyReviewPreview: { fontSize: 10, lineHeight: 17, textAlign: 'right' },
  cardioMinuteInputs: { flexDirection: 'row-reverse', gap: 8 },
  cardioMinuteField: { flex: 1, gap: 5 },
  cardioMinuteLabel: { fontSize: 10, fontWeight: '700', textAlign: 'right' },
  cardioMinuteInput: { minHeight: 40, borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, textAlign: 'right', fontSize: 14 },
  cardioMinuteHint: { fontSize: 10, lineHeight: 16, textAlign: 'right' },
  weeklyReviewActions: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8 },
  weeklyReviewSend: { minHeight: 40, paddingHorizontal: 12, borderRadius: 12, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 7, flex: 1 },
  weeklyReviewSendText: { fontSize: 11, fontWeight: '800' },
  weeklyReviewCancel: { minHeight: 40, minWidth: 70, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  weeklyReviewCancelText: { fontSize: 11, fontWeight: '700' },
  headerActions: { flexDirection: 'row-reverse', gap: 8 },
  headerButton: { width: 36, height: 36, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  disabledButton: { opacity: 0.4 },
  headerTitleGroup: { flexDirection: 'row-reverse', alignItems: 'center', gap: 9 },
  headerTextGroup: { alignItems: 'flex-end', gap: 3 },
  onlineDot: { width: 8, height: 8, borderRadius: 4 },
  chatTitle: { fontSize: 16, fontWeight: '800' },
  chatSubtitle: { fontSize: 10 },
  errorBanner: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginHorizontal: 16, padding: 11, borderRadius: 13 },
  errorText: { flex: 1, textAlign: 'right', writingDirection: 'rtl', fontSize: 11, lineHeight: 17 },
  messageList: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 14, gap: 10 },
  emptyList: { flexGrow: 1, justifyContent: 'center' },
  emptyChat: { alignItems: 'center', paddingHorizontal: 25, gap: 10 },
  emptyTitle: { fontSize: 19, fontWeight: '800', textAlign: 'center' },
  emptyCopy: { fontSize: 12, lineHeight: 19, textAlign: 'center', writingDirection: 'rtl' },
  suggestion: { fontSize: 11, fontWeight: '700', textAlign: 'center', writingDirection: 'rtl', marginTop: 4 },
  messageRow: { width: '100%', flexDirection: 'row' },
  userRow: { justifyContent: 'flex-end' },
  assistantRow: { justifyContent: 'flex-start' },
  messageBubble: { maxWidth: '88%', paddingHorizontal: 14, paddingVertical: 11, borderRadius: 18 },
  messageText: { fontSize: 13, lineHeight: 21, textAlign: 'right', writingDirection: 'rtl' },
  typingRow: { width: '100%', alignItems: 'flex-end' },
  typingBubble: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 10 },
  typingText: { fontSize: 11 },
  composerArea: { paddingHorizontal: 14, paddingTop: 11, borderTopWidth: 1, gap: 7 },
  composer: { flexDirection: 'row', alignItems: 'flex-end', borderWidth: 1, borderRadius: 19, padding: 7, gap: 8 },
  sendButton: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  composerInput: { flex: 1, minHeight: 40, maxHeight: 110, paddingHorizontal: 8, paddingTop: 10, fontSize: 14, textAlign: 'right', writingDirection: 'rtl' },
  composerDisclaimer: { fontSize: 9, textAlign: 'center', writingDirection: 'rtl' },
});
