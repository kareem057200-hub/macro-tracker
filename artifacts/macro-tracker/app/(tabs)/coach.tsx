'use no memo';
import { tx, useUiLanguage , logicalStyle} from '@/lib/i18n';
import { Feather } from '@/components/SafeFeather';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fetch as expoFetch } from 'expo/fetch';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Keyboard,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '@/hooks/useColors';
import { usePrivateOwner } from '@/hooks/usePrivateOwner';
import { useAuth } from '@clerk/expo';

type CoachMessage = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
};
type ApiMessage = Pick<CoachMessage, 'role' | 'content'>;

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
  const { getToken } = useAuth();
  const owner = usePrivateOwner();
  const CONSENT_KEY = owner.key('macro-coach-consent-v1');
  const HISTORY_KEY = owner.key('macro-coach-history-v1');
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

  useEffect(() => {
    let active = true;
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
  }, []);

  const acceptConsent = async () => {
    if (!owner.active()) return;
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

  const send = async () => {
    const text = input.trim();
    if (!text || streaming || !consent) return;

    const currentMessages = [...messages];
    const userMessage: CoachMessage = { id: makeId(), role: 'user', content: text };
    const assistantId = makeId();
    const nextMessages = [...currentMessages, userMessage];
    setMessages(nextMessages);
    setInput('');
    setError('');
    Keyboard.dismiss();
    setStreaming(true);
    setShowTyping(true);

    const history: ApiMessage[] = [
      ...currentMessages.slice(-14).map(({ role, content }) => ({ role, content })),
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
            {tx('عند موافقتك، يُرسل نص سؤالك وسياق المحادثة إلى OpenAI عبر Replit للحصول على الرد. لا تُرسل بيانات الوزن أو الوجبات أو المقاسات تلقائيًا. استخدام المستشار يستهلك رصيد Replit.')}</Text>
          <View style={logicalStyle([styles.consentDivider, { backgroundColor: colors.border }])} />
          <Text style={logicalStyle([styles.consentText, { color: colors.mutedForeground }])}>
            {tx('هذا المستشار للمعلومات العامة وليس للتشخيص أو الطوارئ. استشر مختصًا صحيًا بشأن حالتك الشخصية، ولا تشارك معلومات لا ترغب بإرسالها.')}</Text>
          <Pressable
            onPress={acceptConsent}
            testID="accept-ai-consent"
            style={logicalStyle(({ pressed }) => [styles.consentButton, { backgroundColor: colors.primary, opacity: pressed ? 0.82 : 1 }])}
          >
            <Feather name="arrow-left" size={17} color={colors.primaryForeground} />
            <Text style={logicalStyle([styles.consentButtonText, { color: colors.primaryForeground }])}>{tx('أوافق وأبدأ')}</Text>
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
            onPress={send}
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
            onSubmitEditing={send}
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
