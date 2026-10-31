'use no memo';
import { tx, useUiLanguage , logicalStyle} from '@/lib/i18n';
import { Feather } from '@/components/SafeFeather';
import {
  requestRecordingPermissionsAsync,
  RecordingPresets,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
} from 'expo-audio';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as FileSystem from 'expo-file-system/legacy';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  AppState,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useAnalyzeWorkoutFrame, useSendWorkoutVoiceTurn } from '@workspace/api-client-react';
import { Card, SmallTag } from '@/components/MacroUI';
import { useColors } from '@/hooks/useColors';

type Props = {
  exerciseName: string;
  setNumber: number;
  reps: number;
  weightKg: number;
};

type CameraFacing = 'front' | 'back';
type TechniqueStatus = 'looks_ok' | 'adjust' | 'unclear';

type TechniqueFeedback = {
  status: TechniqueStatus;
  feedback: string;
  cue: string;
  confidence: 'low' | 'medium';
  safetyNote: string;
};

const FRAME_INTERVAL_MS = 8_000;
const MAX_RECORDING_MS = 8_000;

function friendlyError(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message.includes('429')) {
    return tx('وصلنا للحد المؤقت من الطلبات. انتظر قليلًا ثم حاول.');
  }
  return fallback;
}

function removeLocalFile(uri: string | null) {
  if (uri) void FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => undefined);
}

export default function WorkoutLiveCoach({ exerciseName, setNumber, reps, weightKg }: Props) {
  useUiLanguage();
  const colors = useColors();
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const player = useAudioPlayer(null);
  const playerStatus = useAudioPlayerStatus(player);
  const analyzeFrame = useAnalyzeWorkoutFrame();
  const sendVoice = useSendWorkoutVoiceTurn();

  const cameraRef = useRef<CameraView>(null);
  const analyzeFrameMutationRef = useRef(analyzeFrame.mutateAsync);
  const frameBusyRef = useRef(false);
  const voiceBusyRef = useRef(false);
  const recordingRef = useRef(false);
  const liveRef = useRef(false);
  const speakingRef = useRef(false);
  const lastCueRef = useRef('');
  const recordingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const replyAudioUriRef = useRef<string | null>(null);

  const [liveEnabled, setLiveEnabled] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraFacing, setCameraFacing] = useState<CameraFacing>('back');
  const [cameraStatus, setCameraStatus] = useState(tx('الكاميرا متوقفة'));
  const [isFrameAnalyzing, setIsFrameAnalyzing] = useState(false);
  const [feedback, setFeedback] = useState<TechniqueFeedback | null>(null);
  const [recording, setRecording] = useState(false);
  const [voiceBusy, setVoiceBusy] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voiceReply, setVoiceReply] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    analyzeFrameMutationRef.current = analyzeFrame.mutateAsync;
  }, [analyzeFrame.mutateAsync]);

  const endSession = useCallback(() => {
    liveRef.current = false;
    setLiveEnabled(false);
    setCameraReady(false);
    setCameraStatus(tx('الكاميرا متوقفة'));
    setRecording(false);
    recordingRef.current = false;

    if (recordingTimeoutRef.current) {
      clearTimeout(recordingTimeoutRef.current);
      recordingTimeoutRef.current = null;
    }

    if (recorder.isRecording) {
      void recorder.stop().then(() => removeLocalFile(recorder.uri)).catch(() => undefined);
    }
    player.pause();
    speakingRef.current = false;
    setIsSpeaking(false);
    removeLocalFile(replyAudioUriRef.current);
    replyAudioUriRef.current = null;
    void setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => undefined);
  }, [player, recorder]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') endSession();
    });
    return () => subscription.remove();
  }, [endSession]);

  useEffect(() => () => {
    liveRef.current = false;
    if (recordingTimeoutRef.current) clearTimeout(recordingTimeoutRef.current);
    if (recorder.isRecording) void recorder.stop().then(() => removeLocalFile(recorder.uri)).catch(() => undefined);
    player.pause();
    removeLocalFile(replyAudioUriRef.current);
  }, [player, recorder]);

  useEffect(() => {
    speakingRef.current = playerStatus.playing;
    setIsSpeaking(playerStatus.playing);
    if (playerStatus.didJustFinish) {
      removeLocalFile(replyAudioUriRef.current);
      replyAudioUriRef.current = null;
    }
  }, [playerStatus.didJustFinish, playerStatus.playing]);

  const enableSession = async () => {
    if (Platform.OS === 'web') {
      Alert.alert(tx('متاح على الجوال'), tx('استخدم نسخة التطبيق على iPhone أو Android لتشغيل الكاميرا والميكروفون.'));
      return;
    }
    try {
      const permission = cameraPermission?.granted ? cameraPermission : await requestCameraPermission();
      if (!permission.granted) {
        Alert.alert(
          tx('إذن الكاميرا مطلوب'),
          tx('فعّل إذن الكاميرا من إعدادات الجهاز لتشغيل تحليل التكنيك.'),
          [
            { text: tx('ليس الآن'), style: 'cancel' },
            { text: tx('فتح الإعدادات'), onPress: () => void Linking.openSettings() },
          ],
        );
        return;
      }
      setFeedback(null);
      lastCueRef.current = '';
      setVoiceReply('');
      setErrorMessage('');
      setCameraStatus(tx('جاري فتح الكاميرا…'));
      liveRef.current = true;
      setLiveEnabled(true);
    } catch {
      setErrorMessage(tx('تعذر تشغيل الكاميرا. تحقق من أذونات الجهاز ثم حاول مجددًا.'));
    }
  };

  const askToEnableSession = () => {
    Alert.alert(
      tx('قبل تشغيل المدرب المباشر'),
      tx('ستُرسل لقطة من الكاميرا إلى Replit AI كل 8 ثوانٍ أثناء الجلسة، ولن يُسجّل الصوت إلا عند ضغط زر التحدث. لا يحفظ التطبيق اللقطات أو التسجيلات، وقد يستهلك كل تحليل رصيد AI. التقييم تقديري من صور ثابتة ولا يضمن سلامة الحركة.'),
      [
        { text: tx('إلغاء'), style: 'cancel' },
        { text: tx('أوافق، شغّل الكاميرا'), onPress: () => void enableSession() },
      ],
    );
  };

  useEffect(() => {
    if (!liveEnabled || !cameraReady) return undefined;
    let active = true;

    const captureAndAnalyze = async () => {
      if (
        !active ||
        !liveRef.current ||
        frameBusyRef.current ||
        voiceBusyRef.current ||
        recordingRef.current ||
        speakingRef.current
      ) return;

      const camera = cameraRef.current;
      if (!camera) return;
      frameBusyRef.current = true;
      setIsFrameAnalyzing(true);
      setCameraStatus(tx('يتم تحليل لقطة الكاميرا…'));
      let pictureUri: string | null = null;
      try {
        const picture = await camera.takePictureAsync({ quality: 0.42, base64: true, exif: false });
        pictureUri = picture.uri;
        if (!active || !liveRef.current) return;
        if (!picture.base64) throw new Error('Camera frame did not include base64 data');

        const result = await analyzeFrameMutationRef.current({
          data: {
            sessionConsent: true,
            frameBase64: picture.base64,
            exerciseName,
            setNumber,
            reps,
            weightKg,
          },
        });
        if (!active || !liveRef.current) return;
        setFeedback(result);
        lastCueRef.current = result.cue;
        setCameraStatus(tx('سيتم فحص لقطة أخرى بعد 8 ثوانٍ'));
        setErrorMessage('');
      } catch (error) {
        if (active && liveRef.current) {
          setCameraStatus(tx('تعذر تحليل اللقطة'));
          setErrorMessage(friendlyError(error, tx('تعذر تحليل لقطة الكاميرا. تحقق من الاتصال وحاول مجددًا.')));
        }
      } finally {
        removeLocalFile(pictureUri);
        frameBusyRef.current = false;
        setIsFrameAnalyzing(false);
      }
    };

    void captureAndAnalyze();
    const timer = setInterval(() => void captureAndAnalyze(), FRAME_INTERVAL_MS);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [cameraReady, exerciseName, liveEnabled, reps, setNumber, weightKg]);

  const stopRecordingAndSend = async () => {
    if (!recordingRef.current) return;
    recordingRef.current = false;
    setRecording(false);
    if (recordingTimeoutRef.current) {
      clearTimeout(recordingTimeoutRef.current);
      recordingTimeoutRef.current = null;
    }

    let recordingUri: string | null = null;
    try {
      await recorder.stop();
      recordingUri = recorder.uri;
      voiceBusyRef.current = true;
      setVoiceBusy(true);
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
      if (!liveRef.current) return;
      if (!recordingUri) throw new Error('Audio recorder did not return a file');

      const audioBase64 = await FileSystem.readAsStringAsync(recordingUri, { encoding: FileSystem.EncodingType.Base64 });
      if (!liveRef.current) return;
      setErrorMessage('');

      const response = await sendVoice.mutateAsync({
        data: {
          sessionConsent: true,
          audioBase64,
          exerciseName,
          setNumber,
          reps,
          weightKg,
          lastTechniqueCue: lastCueRef.current,
        },
      });
      if (!liveRef.current) return;
      setVoiceReply(response.transcript);

      if (!FileSystem.cacheDirectory) throw new Error('Device cache directory is unavailable');
      const replyUri = `${FileSystem.cacheDirectory}workout-coach-${Date.now()}.mp3`;
      await FileSystem.writeAsStringAsync(replyUri, response.replyAudioBase64, {
        encoding: FileSystem.EncodingType.Base64,
      });
      replyAudioUriRef.current = replyUri;
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
      player.replace(replyUri);
      speakingRef.current = true;
      setIsSpeaking(true);
      player.play();
    } catch (error) {
      if (liveRef.current) {
        setErrorMessage(friendlyError(error, tx('تعذر إرسال السؤال الصوتي. حاول مرة أخرى.')));
      }
    } finally {
      removeLocalFile(recordingUri);
      voiceBusyRef.current = false;
      setVoiceBusy(false);
    }
  };

  const startRecording = async () => {
    if (!liveEnabled || voiceBusyRef.current || speakingRef.current) return;
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          tx('إذن الميكروفون مطلوب'),
          tx('فعّل إذن الميكروفون من إعدادات الجهاز. سيعمل فقط أثناء التسجيل الذي تبدأه بنفسك.'),
          [
            { text: tx('ليس الآن'), style: 'cancel' },
            { text: tx('فتح الإعدادات'), onPress: () => void Linking.openSettings() },
          ],
        );
        return;
      }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      recordingRef.current = true;
      setRecording(true);
      setErrorMessage('');
      recordingTimeoutRef.current = setTimeout(() => void stopRecordingAndSend(), MAX_RECORDING_MS);
    } catch {
      recordingRef.current = false;
      setRecording(false);
      setErrorMessage(tx('تعذر بدء التسجيل. تحقق من إذن الميكروفون ثم حاول مجددًا.'));
    }
  };

  const handleVoiceButton = () => {
    if (recordingRef.current) {
      void stopRecordingAndSend();
    } else {
      void startRecording();
    }
  };

  const statusLabel: Record<TechniqueStatus, string> = {
    looks_ok: tx('لا يظهر خطأ واضح في هذه اللقطة'),
    adjust: tx('يحتاج إلى تعديل'),
    unclear: tx('الصورة غير كافية للحكم'),
  };
  const statusColor = feedback?.status === 'adjust'
    ? colors.destructive
    : feedback?.status === 'looks_ok'
      ? colors.accentForeground
      : colors.mutedForeground;

  return (
    <Card style={logicalStyle(styles.card)}>
      <View style={logicalStyle(styles.header)}>
        <SmallTag label={tx('مدرب AI')} active={liveEnabled} />
        <View style={logicalStyle(styles.headerText)}>
          <Text style={logicalStyle([styles.title, { color: colors.foreground }])}>{tx('مدرب التكنيك المباشر')}</Text>
          <Text style={logicalStyle([styles.subtitle, { color: colors.mutedForeground }])}>
            {exerciseName} {tx(' · المجموعة ')}{setNumber}
          </Text>
        </View>
        <Feather name="activity" size={20} color={colors.primary} />
      </View>

      <Text style={logicalStyle([styles.disclaimer, { color: colors.mutedForeground }])}>
        {tx('يراجع صورًا ثابتة كل 8 ثوانٍ، وليس فيديو الحركة كاملًا. ثبّت الجوال بحيث يظهر جسمك والتمرين. إذا شعرت بألم أو دوخة، أوقف التمرين.')}</Text>

      {liveEnabled ? (
        <>
          <View style={logicalStyle([styles.cameraWrap, { backgroundColor: colors.muted }])}>
            <CameraView
              key={cameraFacing}
              ref={cameraRef}
              style={logicalStyle(styles.cameraPreview)}
              facing={cameraFacing}
              onCameraReady={() => {
                setCameraReady(true);
                setCameraStatus(tx('الكاميرا تعمل — أول تحليل خلال لحظات'));
              }}
              onMountError={() => {
                setCameraReady(false);
                setErrorMessage(tx('تعذر فتح الكاميرا. أغلق أي تطبيق آخر يستخدمها ثم حاول مجددًا.'));
              }}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={tx('تبديل الكاميرا')}
              onPress={() => {
                setCameraReady(false);
                setCameraFacing((current) => current === 'back' ? 'front' : 'back');
              }}
              style={logicalStyle([styles.flipButton, { backgroundColor: colors.card }])}
            >
              <Feather name="refresh-cw" size={16} color={colors.foreground} />
              <Text style={logicalStyle([styles.flipText, { color: colors.foreground }])}>{tx('تبديل الكاميرا')}</Text>
            </Pressable>
          </View>

          <View style={logicalStyle(styles.cameraStatusRow)}>
        {isFrameAnalyzing ? <ActivityIndicator size="small" color={colors.primary} /> : null}
            <Text style={logicalStyle([styles.cameraStatus, { color: colors.mutedForeground }])}>{cameraStatus}</Text>
          </View>

          {feedback ? (
            <View style={logicalStyle([styles.feedbackBox, { backgroundColor: colors.secondary, borderColor: colors.border }])}>
              <Text style={logicalStyle([styles.feedbackStatus, { color: statusColor }])}>{statusLabel[feedback.status]}</Text>
              <Text style={logicalStyle([styles.feedbackText, { color: colors.foreground }])}>{feedback.feedback}</Text>
              <Text style={logicalStyle([styles.cue, { color: colors.primary }])}>{tx('جرّب الآن: ')}{feedback.cue}</Text>
              <Text style={logicalStyle([styles.safetyNote, { color: colors.mutedForeground }])}>
                {feedback.safetyNote} {tx(' · ثقة التحليل ')}{feedback.confidence === 'medium' ? tx('متوسطة') : tx('منخفضة')}
              </Text>
            </View>
          ) : null}

          <View style={logicalStyle(styles.voiceArea)}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={recording ? tx('إرسال السؤال الصوتي') : tx('التحدث مع المدرب')}
              disabled={voiceBusy || isSpeaking}
              onPress={handleVoiceButton}
              style={logicalStyle([
                styles.voiceButton,
                {
                  backgroundColor: recording ? colors.destructive : colors.primary,
                  opacity: voiceBusy || isSpeaking ? 0.55 : 1,
                },
              ])}
            >
              {voiceBusy ? (
                <ActivityIndicator color={colors.primaryForeground} />
              ) : (
                <Feather name={recording ? 'square' : 'mic'} size={18} color={colors.primaryForeground} />
              )}
              <Text style={logicalStyle([styles.voiceButtonText, { color: colors.primaryForeground }])}>
                {recording ? tx('إرسال سؤالي') : voiceBusy ? tx('جاري تجهيز الرد') : isSpeaking ? tx('المدرب يتحدث') : tx('اضغط للتحدث')}
              </Text>
            </Pressable>
            <Text style={logicalStyle([styles.voiceHint, { color: colors.mutedForeground }])}>
              {recording ? tx('التسجيل يتوقف تلقائيًا بعد 8 ثوانٍ.') : tx('الميكروفون لا يعمل إلا بعد ضغطك، اضغط ثانية لإرسال السؤال.')}
            </Text>
          </View>

          {voiceReply ? (
            <View style={logicalStyle([styles.replyBox, { backgroundColor: colors.accent }])}>
              <Text style={logicalStyle([styles.replyLabel, { color: colors.accentForeground }])}>{tx('رد المدرب')}</Text>
              <Text style={logicalStyle([styles.replyText, { color: colors.accentForeground }])}>{voiceReply}</Text>
            </View>
          ) : null}

          <Pressable
            accessibilityRole="button"
            onPress={endSession}
            style={logicalStyle([styles.stopButton, { borderColor: colors.destructive }])}
          >
            <Feather name="square" size={15} color={colors.destructive} />
            <Text style={logicalStyle([styles.stopText, { color: colors.destructive }])}>{tx('إيقاف الكاميرا والمدرب')}</Text>
          </Pressable>
        </>
      ) : (
        <Pressable
          accessibilityRole="button"
          onPress={askToEnableSession}
          style={logicalStyle([styles.startButton, { backgroundColor: colors.primary }])}
        >
          <Feather name="video" size={18} color={colors.primaryForeground} />
          <Text style={logicalStyle([styles.startButtonText, { color: colors.primaryForeground }])}>{tx('تشغيل الكاميرا والمدرب')}</Text>
        </Pressable>
      )}

      {errorMessage ? (
        <Text accessibilityRole="alert" style={logicalStyle([styles.errorText, { color: colors.destructive }])}>
          {errorMessage}
        </Text>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: 14 },
  header: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10 },
  headerText: { flex: 1, alignItems: 'flex-end', gap: 3 },
  title: { fontSize: 16, fontWeight: '800', textAlign: 'right' },
  subtitle: { fontSize: 12, textAlign: 'right' },
  disclaimer: { fontSize: 12, lineHeight: 19, textAlign: 'right' },
  cameraWrap: { height: 230, borderRadius: 18, overflow: 'hidden', position: 'relative' },
  cameraPreview: { width: '100%', height: '100%' },
  flipButton: {
    position: 'absolute',
    left: 10,
    bottom: 10,
    minHeight: 36,
    borderRadius: 12,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  flipText: { fontSize: 11, fontWeight: '700' },
  cameraStatusRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 7 },
  cameraStatus: { flex: 1, fontSize: 11, textAlign: 'right' },
  feedbackBox: { borderWidth: 1, borderRadius: 16, padding: 13, gap: 7 },
  feedbackStatus: { fontSize: 13, fontWeight: '800', textAlign: 'right' },
  feedbackText: { fontSize: 13, lineHeight: 20, textAlign: 'right' },
  cue: { fontSize: 13, fontWeight: '800', lineHeight: 20, textAlign: 'right' },
  safetyNote: { fontSize: 11, lineHeight: 17, textAlign: 'right' },
  voiceArea: { gap: 8 },
  voiceButton: {
    minHeight: 48,
    borderRadius: 15,
    paddingHorizontal: 14,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  voiceButtonText: { fontSize: 14, fontWeight: '800' },
  voiceHint: { fontSize: 11, lineHeight: 17, textAlign: 'right' },
  replyBox: { borderRadius: 15, padding: 12, gap: 5 },
  replyLabel: { fontSize: 11, fontWeight: '800', textAlign: 'right' },
  replyText: { fontSize: 13, lineHeight: 20, textAlign: 'right' },
  stopButton: {
    minHeight: 42,
    borderWidth: 1,
    borderRadius: 13,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  stopText: { fontSize: 12, fontWeight: '800' },
  startButton: {
    minHeight: 48,
    borderRadius: 15,
    paddingHorizontal: 14,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  startButtonText: { fontSize: 14, fontWeight: '800' },
  errorText: { fontSize: 12, lineHeight: 18, textAlign: 'right' },
});
