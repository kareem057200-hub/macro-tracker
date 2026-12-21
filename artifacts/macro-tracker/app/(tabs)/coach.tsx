'use no memo';
import { tx, useUiLanguage, uiLocale, logicalStyle } from '@/lib/i18n';
import { Feather } from '@/components/SafeFeather';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fetch as expoFetch } from 'expo/fetch';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useRef, useState } from 'react';
import { router } from 'expo-router';
import { AppText as Text } from '@/components/AppTypography';
import { ActivityIndicator, FlatList, Keyboard, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Alert } from '@/lib/alert';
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
} from '@/lib/weekly-review';

type CoachMessage = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
};
type ApiMessage = Pick<CoachMessage, 'role' | 'content'>;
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
  const HISTORY_KEY = owner.key('macro-coach-history-v1');
  const macro = useMacro();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const inputRef = useRef<TextInput>(null);
  const [messages, setMessages] = useState<CoachMessage[]>([]);
  const [input, setInput] = useState('');
  const [ready, setReady] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [showTyping, setShowTyping] = useState(false);
  const [error, setError] = useState('');
  const [weeklyReviewInfo, setWeeklyReviewInfo] = useState('');

  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn) {
      setMessages([]);
      setReady(true);
      return;
    }
    let active = true;
    setReady(false);
    AsyncStorage.getItem(HISTORY_KEY)
      .then((savedHistory) => {
        if (!active) return;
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
  }, [HISTORY_KEY, isLoaded, isSignedIn]);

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
    if (!isSignedIn || !text || streaming) return;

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

  const sendWeeklyReview = () => {
    if (!macro.ready || streaming || !owner.active()) return;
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
      setWeeklyReviewInfo(tx('سجّل بيانات أسبوعك أولًا.'));
      return;
    }
    setWeeklyReviewInfo('');
    const prompt = makeWeeklyReviewPrompt(review, uiLocale() === 'ar-SA' ? 'ar' : 'en');
    void send(prompt);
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
      <View style={logicalStyle([styles.guestCoachScreen, { backgroundColor: colors.background, paddingTop: insets.top + 16 }])}>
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

  return (
    <KeyboardAvoidingView
      style={logicalStyle([styles.chatScreen, { backgroundColor: colors.background, paddingTop: insets.top + 8 }])}
      behavior="padding"
      keyboardVerticalOffset={0}
    >
      <View style={logicalStyle(styles.chatHeader)}>
        <View style={logicalStyle(styles.headerActions)}>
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

      <View style={logicalStyle(styles.weeklyReviewWrap)}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tx('حلّل سجلات الأسبوع')}
          onPress={sendWeeklyReview}
          disabled={streaming || !macro.ready}
          style={logicalStyle(({ pressed }) => [
            styles.weeklyReviewButton,
            { backgroundColor: colors.secondary, borderColor: colors.border, opacity: streaming || !macro.ready ? 0.5 : pressed ? 0.75 : 1 },
          ])}
          testID="prepare-weekly-review"
        >
          <Feather name="activity" size={16} color={colors.primary} />
          <Text style={logicalStyle([styles.weeklyReviewButtonText, { color: colors.foreground }])}>
            {tx('حلّل أسبوعي')}</Text>
        </Pressable>
        {weeklyReviewInfo ? (
          <Text accessibilityRole="alert" style={logicalStyle([styles.weeklyReviewHint, { color: colors.mutedForeground }])}>
            {weeklyReviewInfo}</Text>
        ) : null}
      </View>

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
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  loadingScreen: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  guestCoachScreen: { flex: 1, paddingHorizontal: 20, justifyContent: 'center', gap: 20 },
  guestCoachCard: { alignItems: 'center', gap: 14, borderRadius: 23, padding: 22, borderWidth: 1 },
  guestCoachTitle: { fontSize: 19, fontWeight: '800', textAlign: 'center', writingDirection: 'rtl' },
  guestCoachBody: { fontSize: 14, lineHeight: 23, textAlign: 'center', writingDirection: 'rtl' },
  guestCoachButton: { width: '100%', minHeight: 50, borderRadius: 15, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 9, marginTop: 3 },
  guestCoachButtonText: { fontSize: 14, fontWeight: '800' },
  coachHeader: { alignItems: 'center', gap: 8 },
  coachIcon: { width: 58, height: 58, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  coachTitle: { fontSize: 24, fontWeight: '800', textAlign: 'center' },
  coachSubtitle: { fontSize: 13, textAlign: 'center', writingDirection: 'rtl' },
  chatScreen: { flex: 1 },
  chatHeader: { minHeight: 62, paddingHorizontal: 18, paddingBottom: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  weeklyReviewWrap: { paddingHorizontal: 16, paddingBottom: 8, gap: 5 },
  weeklyReviewButton: { minHeight: 42, borderRadius: 14, borderWidth: 1, paddingHorizontal: 12, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 8 },
  weeklyReviewButtonText: { fontSize: 12, fontWeight: '800' },
  weeklyReviewHint: { fontSize: 10, lineHeight: 16, textAlign: 'right', paddingHorizontal: 4 },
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
});
