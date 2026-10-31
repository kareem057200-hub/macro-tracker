'use no memo';
import { tx, useUiLanguage , logicalStyle} from '@/lib/i18n';
import { useUnsavedWork } from '@/lib/app-updates';
import { Feather } from '@/components/SafeFeather';
import { useAuth } from '@clerk/expo';
import {
  askExerciseAssistant,
  useAskExerciseAssistant,
  type ExerciseAssistantInput,
  type ExerciseAssistantReply,
} from '@workspace/api-client-react';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '@/hooks/useColors';
import { useSubscription } from '@/lib/subscriptions';
import { AccessGate, ReplyCard, styles } from '@/components/ExerciseAssistantViews';

export { ExerciseAssistantEntry } from '@/components/ExerciseAssistantViews';

type Intent = ExerciseAssistantInput['intent'];
type Photo = { uri: string; base64: string; temp: boolean };
type ChatItem =
  | { id: string; role: 'user'; text: string; intent: Intent; withPhoto: boolean }
  | { id: string; role: 'assistant'; reply: ExerciseAssistantReply };
type Problem = { message: string; retryable: boolean; action?: 'signin' | 'subscribe' | 'refresh' };

const MAX_BASE64 = 2_400_000;
const MAX_BYTES = 1_800_000;
const DEADLINE_MS = 60_000;
const QUESTION_MAX = 1000;

const INTENTS: { id: Intent; label: string; hint: string; icon: React.ComponentProps<typeof Feather>['name'] }[] = [
  { id: 'equipment', get label() { return tx('جهاز لا أعرفه'); }, get hint() { return tx('صوّر الجهاز أو اكتب اسمه'); }, icon: 'tool' },
  { id: 'technique', get label() { return tx('طريقة الأداء'); }, get hint() { return tx('صورة ثابتة لوضعيتك أو وصف'); }, icon: 'user-check' },
  { id: 'question', get label() { return tx('سؤال عام'); }, get hint() { return tx('أي سؤال عن تمرين'); }, icon: 'help-circle' },
];

const makeId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

function deleteTemp(photo: Photo | null) {
  if (!photo?.temp || Platform.OS === 'web') return;
  void FileSystem.deleteAsync(photo.uri, { idempotent: true }).catch(() => undefined);
}

function statusOf(e: unknown): number | undefined {
  if (e && typeof e === 'object' && 'status' in e) {
    const s = (e as { status?: unknown }).status;
    return typeof s === 'number' ? s : undefined;
  }
  return undefined;
}

function describeError(e: unknown, timedOut: boolean): Problem {
  if (timedOut) return { message: tx('تجاوز الطلب 60 ثانية دون رد. رسالتك محفوظة، أعد المحاولة.'), retryable: true };
  switch (statusOf(e)) {
    case 400: return { message: tx('لم يقبل الخادم الطلب. اختصر السؤال أو جرّب صورة أوضح وأصغر.'), retryable: false };
    case 401: return { message: tx('انتهت جلستك. سجّل الدخول مجددًا لاستخدام المساعد.'), retryable: false, action: 'signin' };
    case 402: return { message: tx('المساعد متاح للمشتركين فقط، ولم يتأكد الخادم من اشتراك نشط.'), retryable: false, action: 'subscribe' };
    case 429: return { message: tx('هناك طلب ذكاء اصطناعي آخر قيد المعالجة على حسابك. انتظر قليلًا حتى ينتهي ثم أعد المحاولة.'), retryable: true };
    case 502: return { message: tx('تعذر الحصول على رد صالح من مزوّد الذكاء الاصطناعي. أعد المحاولة.'), retryable: true };
    case 503: return { message: tx('المساعد غير متاح مؤقتًا على الخادم. حاول بعد قليل.'), retryable: true };
    case undefined: return { message: tx('تعذر الاتصال. تحقق من الإنترنت؛ رسالتك وصورتك ما زالت هنا.'), retryable: true };
    default: return { message: tx('حدث خطأ غير متوقع ({0}). أعد المحاولة.', statusOf(e)), retryable: true };
  }
}

function historyFrom(items: ChatItem[]): NonNullable<ExerciseAssistantInput['history']> {
  return items
    .map((item) => {
      if (item.role === 'user') {
        const content = (item.text || (item.withPhoto ? tx('أرسلت صورة ثابتة للتحليل.') : '')).slice(0, 2500);
        return content ? { role: 'user' as const, content } : null;
      }
      const r = item.reply;
      const content = [r.exerciseName, r.answer, r.clarificationQuestion].filter(Boolean).join('\n').slice(0, 2500);
      return content ? { role: 'assistant' as const, content } : null;
    })
    .filter((x): x is { role: 'user' | 'assistant'; content: string } => !!x)
    .slice(-6);
}

/* ---------- Modal ---------- */

export default function ExerciseAssistantModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  useUiLanguage();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { isSignedIn, userId } = useAuth();
  const { server } = useSubscription();
  const allowed = !!isSignedIn && server.kind === 'ok' && server.status.configured && server.status.active;
  const revoked = !isSignedIn || server.kind === 'signedOut' || (server.kind === 'ok' && (!server.status.active || !server.status.configured));

  const [intent, setIntent] = useState<Intent>('equipment');
  const [question, setQuestion] = useState('');
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [consent, setConsent] = useState(false);
  const [items, setItems] = useState<ChatItem[]>([]);
  const [pending, setPending] = useState(false);
  const [picking, setPicking] = useState<'camera' | 'gallery' | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [photoNote, setPhotoNote] = useState<string | null>(null);
  useUnsavedWork('exercise-assistant', visible && (pending || !!question.trim() || !!photo));

  const genRef = useRef(0);
  const controllerRef = useRef<AbortController | null>(null);
  const inFlightRef = useRef(false);
  const photoRef = useRef<Photo | null>(null);
  photoRef.current = photo;
  const scrollRef = useRef<ScrollView>(null);

  const mutation = useAskExerciseAssistant({
    mutation: {
      gcTime: 0,
      mutationFn: ({ data }) => {
        const signal = controllerRef.current?.signal;
        return new Promise<ExerciseAssistantReply>((resolve, reject) => {
          if (!signal || signal.aborted) { reject(new Error('aborted')); return; }
          const onAbort = () => reject(new Error('aborted'));
          signal.addEventListener('abort', onAbort, { once: true });
          askExerciseAssistant(data, { signal }).then(
            (r) => { signal.removeEventListener('abort', onAbort); resolve(r); },
            (e) => { signal.removeEventListener('abort', onAbort); reject(e); },
          );
        });
      },
    },
  });
  const mutateRef = useRef(mutation.mutateAsync);
  mutateRef.current = mutation.mutateAsync;
  const resetMutationRef = useRef(mutation.reset);
  resetMutationRef.current = mutation.reset;

  const resetAll = useCallback(() => {
    genRef.current += 1;
    controllerRef.current?.abort();
    controllerRef.current = null;
    inFlightRef.current = false;
    resetMutationRef.current();
    deleteTemp(photoRef.current);
    setPhoto(null);
    setConsent(false);
    setQuestion('');
    setItems([]);
    setPending(false);
    setPicking(null);
    setProblem(null);
    setPhotoNote(null);
    setIntent('equipment');
  }, []);

  const close = useCallback(() => {
    resetAll();
    onClose();
  }, [resetAll, onClose]);

  // Account switch or sign-out: wipe everything.
  const ownerRef = useRef(userId);
  useEffect(() => {
    if (ownerRef.current !== userId) {
      ownerRef.current = userId;
      resetAll();
    }
  }, [userId, resetAll]);

  // Access revoked while open: abort and clear.
  useEffect(() => {
    if (revoked) resetAll();
  }, [revoked, resetAll]);

  // Closed externally.
  useEffect(() => {
    if (!visible) resetAll();
  }, [visible, resetAll]);

  useEffect(() => () => { genRef.current += 1; controllerRef.current?.abort(); deleteTemp(photoRef.current); }, []);

  const pick = async (source: 'camera' | 'gallery') => {
    if (picking || pending) return;
    setPhotoNote(null);
    if (source === 'camera' && Platform.OS === 'web') {
      setPhotoNote(tx('الكاميرا غير مدعومة في المتصفح هنا. اختر صورة من جهازك بدلًا من ذلك.'));
      return;
    }
    const gen = genRef.current;
    const live = () => gen === genRef.current;
    setPicking(source);
    let cameraUri: string | null = null;
    try {
      if (Platform.OS !== 'web') {
        const perm = source === 'camera'
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!live()) return;
        if (!perm.granted) {
          setPhotoNote(source === 'camera'
            ? tx('لم تسمح باستخدام الكاميرا. فعّل الإذن من الإعدادات أو اختر صورة من المعرض أو اكتب سؤالك.')
            : tx('لم تسمح بالوصول للصور. فعّل الإذن من الإعدادات أو اكتب سؤالك.'));
          return;
        }
      }
      const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1, exif: false, allowsEditing: false };
      const result = source === 'camera'
        ? await ImagePicker.launchCameraAsync(opts)
        : await ImagePicker.launchImageLibraryAsync(opts);
      const asset = result.canceled ? undefined : result.assets[0];
      // Camera output lives in app cache (never the user's gallery original); always cleaned in finally.
      if (source === 'camera' && asset?.uri) cameraUri = asset.uri;
      if (!live()) return;
      if (!asset) return; // keep prior draft/photo
      const longest = Math.max(asset.width || 0, asset.height || 0);
      const actions: ImageManipulator.Action[] = longest > 1280
        ? [{ resize: (asset.width || 0) >= (asset.height || 0) ? { width: 1280 } : { height: 1280 } }]
        : [];
      const out = await ImageManipulator.manipulateAsync(asset.uri, actions, {
        compress: 0.65,
        format: ImageManipulator.SaveFormat.JPEG,
        base64: true,
      });
      const next: Photo = { uri: out.uri, base64: out.base64 ?? '', temp: true };
      if (!live()) { deleteTemp(next); return; }
      const bytes = Math.floor((next.base64.length * 3) / 4);
      if (!next.base64 || next.base64.length < 32) {
        deleteTemp(next);
        setPhotoNote(tx('تعذّر تجهيز الصورة. جرّب صورة أخرى.'));
        return;
      }
      if (next.base64.length > MAX_BASE64 || bytes > MAX_BYTES) {
        deleteTemp(next);
        setPhotoNote(tx('الصورة أكبر من الحد المسموح (1.8 ميجابايت) بعد الضغط. اقترب من الجهاز أو اختر صورة أبسط.'));
        return;
      }
      deleteTemp(photoRef.current);
      setPhoto(next);
      setConsent(false);
      setProblem(null);
    } catch {
      if (live()) setPhotoNote(source === 'camera' ? tx('تعذّر فتح الكاميرا. اختر صورة من المعرض أو اكتب سؤالك.') : tx('تعذّر فتح المعرض. حاول مرة أخرى أو اكتب سؤالك.'));
    } finally {
      if (cameraUri && Platform.OS !== 'web') {
        void FileSystem.deleteAsync(cameraUri, { idempotent: true }).catch(() => undefined);
      }
      if (live()) setPicking(null);
    }
  };

  const removePhoto = () => {
    deleteTemp(photo);
    setPhoto(null);
    setConsent(false);
    setPhotoNote(null);
  };

  const trimmed = question.trim();
  const hasInput = !!trimmed || !!photo;
  const needsConsent = !!photo && !consent;
  const canSend = allowed && hasInput && !needsConsent && !pending && !picking;

  const send = async () => {
    if (!canSend || inFlightRef.current) return;
    inFlightRef.current = true;
    const gen = genRef.current;
    const controller = new AbortController();
    controllerRef.current = controller;
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; controller.abort(); }, DEADLINE_MS);
    const sentPhoto = photo;
    const sentText = trimmed.slice(0, QUESTION_MAX);
    const sentIntent = intent;
    const data: ExerciseAssistantInput = {
      intent: sentIntent,
      ...(sentText ? { question: sentText } : {}),
      ...(sentPhoto ? { imageBase64: sentPhoto.base64, mimeType: 'image/jpeg' as const, photoConsent: true } : {}),
      ...(items.length ? { history: historyFrom(items) } : {}),
    };
    setPending(true);
    setProblem(null);
    try {
      const reply = await mutateRef.current({ data });
      if (gen !== genRef.current || controllerRef.current !== controller) return;
      setItems((cur) => [
        ...cur,
        { id: makeId(), role: 'user', text: sentText, intent: sentIntent, withPhoto: !!sentPhoto },
        { id: makeId(), role: 'assistant', reply },
      ]);
      setQuestion('');
      deleteTemp(sentPhoto);
      setPhoto(null);
      setConsent(false);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
    } catch (e) {
      if (gen !== genRef.current || controllerRef.current !== controller) return;
      if (controller.signal.aborted && !timedOut) return;
      setProblem(describeError(e, timedOut));
    } finally {
      clearTimeout(timer);
      resetMutationRef.current();
      if (gen === genRef.current && controllerRef.current === controller) {
        controllerRef.current = null;
        inFlightRef.current = false;
        setPending(false);
      }
    }
  };

  const cancelRequest = () => {
    controllerRef.current?.abort();
    controllerRef.current = null;
    inFlightRef.current = false;
    genRef.current += 1;
    setPending(false);
    resetMutationRef.current();
    setProblem({ message: tx('أُلغي الطلب. رسالتك ما زالت هنا.'), retryable: true });
  };

  const activeIntent = INTENTS.find((x) => x.id === intent)!;
  const topPad = Platform.OS === 'web' ? 24 : insets.top;
  const bottomPad = Platform.OS === 'web' ? 34 : insets.bottom;

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={close}>
      <View style={logicalStyle([styles.modal, { backgroundColor: colors.background, paddingTop: topPad }])}>
        <View style={logicalStyle([styles.header, { borderBottomColor: colors.border }])}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tx('إغلاق المساعد ومسح المحادثة')}
            onPress={close}
            hitSlop={8}
            testID="assistant-close"
            style={logicalStyle([styles.closeBtn, { backgroundColor: colors.muted }])}
          >
            <Feather name="x" size={19} color={colors.foreground} />
          </Pressable>
          <View style={logicalStyle({ flex: 1, alignItems: 'flex-end' })}>
            <Text style={logicalStyle([styles.headerTitle, { color: colors.foreground }])}>{tx('مساعد الأجهزة والأداء')}</Text>
            <Text style={logicalStyle([styles.headerSub, { color: colors.mutedForeground }])}>{tx('المحادثة تُمسح عند الإغلاق ولا تُحفظ')}</Text>
          </View>
        </View>

        <KeyboardAvoidingView behavior="padding" style={logicalStyle({ flex: 1 })}>
          <ScrollView
            ref={scrollRef}
            contentContainerStyle={[styles.scroll, { paddingBottom: 24 }]}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
          >
            {!allowed ? (
              <AccessGate onClose={close} />
            ) : items.length === 0 ? (
              <View style={logicalStyle(styles.intro)}>
                <Text style={logicalStyle([styles.introTitle, { color: colors.foreground }])}>{tx('لا تخمّن ضبط الجهاز.')}</Text>
                <Text style={logicalStyle([styles.introBody, { color: colors.mutedForeground }])}>
                  {tx('صوّر الجهاز أو اكتب اسم التمرين، وتحصل على الضبط والخطوات والأخطاء الشائعة بالعربي. الرد إرشادي ولا يغني عن مدرب النادي.')}</Text>
              </View>
            ) : (
              items.map((item) =>
                item.role === 'user' ? (
                  <View key={item.id} style={logicalStyle([styles.userBubble, { backgroundColor: colors.secondary }])}>
                    <Text style={logicalStyle([styles.userMeta, { color: colors.secondaryForeground }])}>
                      {INTENTS.find((x) => x.id === item.intent)?.label}{item.withPhoto ? tx(' · مع صورة') : ''}
                    </Text>
                    {item.text ? <Text style={logicalStyle([styles.body, { color: colors.secondaryForeground }])}>{item.text}</Text> : null}
                  </View>
                ) : (
                  <ReplyCard key={item.id} reply={item.reply} />
                ),
              )
            )}
            {pending ? (
              <View style={logicalStyle([styles.pending, { backgroundColor: colors.card, borderColor: colors.border }])} accessibilityLiveRegion="polite">
                <ActivityIndicator color={colors.primary} />
                <Text style={logicalStyle([styles.small, { color: colors.mutedForeground, flex: 1 }])}>
                  {photo ? tx('نقرأ الصورة ونجهّز الإرشاد…') : tx('نجهّز الإرشاد…')}
                </Text>
                <Pressable accessibilityRole="button" onPress={cancelRequest} style={logicalStyle(styles.textBtn)} testID="assistant-cancel">
                  <Text style={logicalStyle({ color: colors.destructive, fontWeight: '800', fontSize: 13 })}>{tx('إلغاء')}</Text>
                </Pressable>
              </View>
            ) : null}
            {problem ? (
              <View style={logicalStyle([styles.problem, { borderColor: colors.destructive, backgroundColor: colors.card }])} accessibilityLiveRegion="assertive">
                <View style={logicalStyle(styles.problemRow)}>
                  <Feather name="alert-circle" size={16} color={colors.destructive} />
                  <Text style={logicalStyle([styles.body, { color: colors.foreground, flex: 1 }])}>{problem.message}</Text>
                </View>
                <View style={logicalStyle(styles.problemActions)}>
                  {problem.retryable ? (
                    <Pressable accessibilityRole="button" onPress={() => { void send(); }} disabled={!canSend} testID="assistant-retry"
                      style={logicalStyle([styles.smallBtn, { backgroundColor: colors.primary, opacity: canSend ? 1 : 0.5 }])}>
                      <Feather name="rotate-cw" size={14} color={colors.primaryForeground} />
                      <Text style={logicalStyle([styles.smallBtnText, { color: colors.primaryForeground }])}>{tx('أعد المحاولة')}</Text>
                    </Pressable>
                  ) : null}
                  {problem.action === 'signin' ? (
                    <Pressable accessibilityRole="button" onPress={() => { close(); router.push('/sign-in'); }} style={logicalStyle([styles.smallBtn, { backgroundColor: colors.secondary }])}>
                      <Text style={logicalStyle([styles.smallBtnText, { color: colors.secondaryForeground }])}>{tx('تسجيل الدخول')}</Text>
                    </Pressable>
                  ) : null}
                  {problem.action === 'subscribe' ? (
                    <Pressable accessibilityRole="button" onPress={() => { close(); router.push('/subscription'); }} style={logicalStyle([styles.smallBtn, { backgroundColor: colors.secondary }])}>
                      <Text style={logicalStyle([styles.smallBtnText, { color: colors.secondaryForeground }])}>{tx('عرض الاشتراك')}</Text>
                    </Pressable>
                  ) : null}
                  {photo ? (
                    <Pressable accessibilityRole="button" onPress={removePhoto} style={logicalStyle([styles.smallBtn, { backgroundColor: colors.muted }])}>
                      <Text style={logicalStyle([styles.smallBtnText, { color: colors.foreground }])}>{tx('أرسل بدون صورة')}</Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            ) : null}
          </ScrollView>

          {allowed ? (
            <View style={logicalStyle([styles.composer, { backgroundColor: colors.card, borderTopColor: colors.border, paddingBottom: bottomPad + 10 }])}>
              <View style={logicalStyle(styles.intents)} accessibilityRole="radiogroup">
                {INTENTS.map((it) => {
                  const on = it.id === intent;
                  return (
                    <Pressable
                      key={it.id}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: on, disabled: pending }}
                      accessibilityLabel={it.label}
                      disabled={pending}
                      onPress={() => setIntent(it.id)}
                      testID={`assistant-intent-${it.id}`}
                      style={logicalStyle([styles.intent, { backgroundColor: on ? colors.foreground : colors.muted }])}
                    >
                      <Feather name={it.icon} size={13} color={on ? colors.background : colors.mutedForeground} />
                      <Text style={logicalStyle([styles.intentText, { color: on ? colors.background : colors.mutedForeground }])} numberOfLines={1}>{it.label}</Text>
                    </Pressable>
                  );
                })}
              </View>

              {photo ? (
                <View style={logicalStyle([styles.photoBox, { borderColor: colors.border }])}>
                  <Image source={{ uri: photo.uri }} style={logicalStyle(styles.photo)} accessibilityLabel={tx('معاينة الصورة المختارة')} />
                  <View style={logicalStyle({ flex: 1, gap: 8 })}>
                    <Pressable
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: consent }}
                      accessibilityLabel={tx('أوافق على إرسال هذه الصورة لمعالجتها عبر Replit AI / OpenAI')}
                      onPress={() => setConsent((c) => !c)}
                      disabled={pending}
                      testID="assistant-photo-consent"
                      style={logicalStyle(styles.consentRow)}
                    >
                      <View style={logicalStyle([styles.check, { borderColor: consent ? colors.primary : colors.mutedForeground, backgroundColor: consent ? colors.primary : 'transparent' }])}>
                        {consent ? <Feather name="check" size={13} color={colors.primaryForeground} /> : null}
                      </View>
                      <Text style={logicalStyle([styles.consentText, { color: colors.foreground }])}>
                        {tx('أوافق على إرسال هذه الصورة لمعالجتها عبر Replit AI / OpenAI عند الضغط على إرسال فقط. تأكدت أنها لا تُظهر أشخاصًا آخرين أو بيانات تعرّف بي. لا يحتفظ التطبيق بالصورة ولا المحادثة على جهازك أو في حسابك أو مزامنته.')}</Text>
                    </Pressable>
                    <Pressable accessibilityRole="button" accessibilityLabel={tx('إزالة الصورة')} onPress={removePhoto} disabled={pending} testID="assistant-remove-photo" style={logicalStyle(styles.removeRow)}>
                      <Feather name="trash-2" size={13} color={colors.destructive} />
                      <Text style={logicalStyle({ color: colors.destructive, fontSize: 12, fontWeight: '700' })}>{tx('إزالة الصورة')}</Text>
                    </Pressable>
                  </View>
                </View>
              ) : null}

              {photoNote ? (
                <View style={logicalStyle([styles.note, { backgroundColor: colors.muted }])} accessibilityLiveRegion="polite">
                  <Feather name="info" size={14} color={colors.foreground} />
                  <Text style={logicalStyle([styles.small, { color: colors.foreground, flex: 1 }])}>{photoNote}</Text>
                </View>
              ) : null}

              <View style={logicalStyle(styles.inputRow)}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={tx('أرسل السؤال')}
                  accessibilityState={{ disabled: !canSend }}
                  onPress={() => { void send(); }}
                  disabled={!canSend}
                  testID="assistant-send"
                  style={logicalStyle([styles.sendBtn, { backgroundColor: colors.primary, opacity: canSend ? 1 : 0.4 }])}
                >
                  {pending ? <ActivityIndicator color={colors.primaryForeground} /> : <Feather name="arrow-up" size={20} color={colors.primaryForeground} />}
                </Pressable>
                <TextInput
                  value={question}
                  onChangeText={setQuestion}
                  placeholder={items.length ? tx('اكتب سؤال متابعة…') : activeIntent.hint}
                  placeholderTextColor={colors.mutedForeground}
                  maxLength={QUESTION_MAX}
                  multiline
                  editable={!pending}
                  accessibilityLabel={tx('سؤالك أو اسم التمرين')}
                  testID="assistant-question"
                  style={logicalStyle([styles.input, { backgroundColor: colors.background, borderColor: colors.border, color: colors.foreground }])}
                />
                <View style={logicalStyle(styles.mediaCol)}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={tx('التقط صورة بالكاميرا')}
                    onPress={() => { void pick('camera'); }}
                    disabled={!!picking || pending}
                    testID="assistant-take-photo"
                    style={logicalStyle([styles.mediaBtn, { backgroundColor: colors.secondary }])}
                  >
                    {picking === 'camera' ? <ActivityIndicator size="small" color={colors.secondaryForeground} /> : <Feather name="camera" size={17} color={colors.secondaryForeground} />}
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={tx('اختر صورة من المعرض')}
                    onPress={() => { void pick('gallery'); }}
                    disabled={!!picking || pending}
                    testID="assistant-pick-photo"
                    style={logicalStyle([styles.mediaBtn, { backgroundColor: colors.secondary }])}
                  >
                    {picking === 'gallery' ? <ActivityIndicator size="small" color={colors.secondaryForeground} /> : <Feather name="image" size={17} color={colors.secondaryForeground} />}
                  </Pressable>
                </View>
              </View>
              <Text style={logicalStyle([styles.hintLine, { color: colors.mutedForeground }])}>
                {needsConsent ? tx('وافق على إرسال الصورة أولًا، أو أزلها وأرسل نصًا.') : !hasInput ? tx('اكتب سؤالًا أو أضف صورة.') : `${question.length}/${QUESTION_MAX}`}
              </Text>
            </View>
          ) : null}
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

