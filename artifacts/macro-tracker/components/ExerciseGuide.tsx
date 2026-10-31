'use no memo';
import { Feather } from '@/components/SafeFeather';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useEvent } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getLibraryExercise, type LibraryExercise } from '@/lib/exercise-library';
import { localizeExercise, resolveExerciseMedia } from '@/lib/exercise-i18n';
import { getCurrentLanguage, translate, useI18n, type AppLanguage, tx, useUiLanguage } from '@/lib/i18n';
import type { DictKey } from '@/lib/i18n-dictionary';
import { useColors } from '@/hooks/useColors';

export function isHoldExercise(libraryId?: string | null) {
  return libraryId === 'plank' || libraryId === 'side-plank' ||
    (getLibraryExercise(libraryId)?.durationSeconds ?? 0) > 0;
}

export function equipmentLabel(exercise: LibraryExercise, lang: AppLanguage = getCurrentLanguage()) {
  return exercise.equipment ? translate(`equip.${exercise.equipment}` as DictKey, undefined, lang) : '';
}
export function muscleLabel(exercise: LibraryExercise, lang: AppLanguage = getCurrentLanguage()) {
  return exercise.muscle ? translate(`muscle.${exercise.muscle}` as DictKey, undefined, lang) : '';
}

function GuideVideo({ uri, poster, onAudioFallback }: { uri: string; poster?: string; onAudioFallback?: () => void }) {
  useUiLanguage();
  const colors = useColors();
  const { t } = useI18n();
  const player = useVideoPlayer(uri, (p) => { p.loop = false; });
  const { status } = useEvent(player, 'statusChange', { status: player.status });
  useEffect(() => () => { try { player.pause(); } catch { /* released */ } }, [player]);
  void poster;
  return (
    <View style={[styles.videoFrame, { backgroundColor: colors.foreground }]}>
      <VideoView
        player={player}
        style={StyleSheet.absoluteFill}
        nativeControls
        contentFit="contain"
        fullscreenOptions={{ enable: true }}
      />
      {status === 'loading' ? (
        <View style={styles.videoOverlay} pointerEvents="none">
          <ActivityIndicator color={colors.background} />
          <Text style={[styles.overlayText, { color: colors.background }]}>{t('ex.videoLoading')}</Text>
        </View>
      ) : null}
      {status === 'error' ? (
        <View style={styles.videoOverlay}>
          <Text style={[styles.overlayText, { color: colors.background }]}>{t('ex.videoError')}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => { player.replace(uri); }}
            style={[styles.retry, { backgroundColor: colors.primary }]}
          >
            <Text style={{ color: colors.primaryForeground, fontWeight: '800' }}>{t('common.retry')}</Text>
          </Pressable>
          {onAudioFallback ? <Pressable accessibilityRole="button" onPress={onAudioFallback} style={styles.retry}>
            <Text style={{ color: colors.background, fontWeight: '800' }}>{t('ex.audioInstead')}</Text>
          </Pressable> : null}
        </View>
      ) : null}
    </View>
  );
}

function GuideAudio({ uri }: { uri: string }) {
  useUiLanguage();
  const colors = useColors();
  const { t, row, textAlign } = useI18n();
  const player = useAudioPlayer(uri);
  const status = useAudioPlayerStatus(player);
  const [timedOut, setTimedOut] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (status.isLoaded) { setTimedOut(false); return; }
    const timer = setTimeout(() => setTimedOut(true), 15000);
    return () => clearTimeout(timer);
  }, [status.isLoaded, uri, attempt]);
  useEffect(() => () => { try { player.pause(); } catch { /* released */ } }, [player]);
  const toggle = () => {
    if (status.playing) { player.pause(); return; }
    if (status.duration > 0 && status.currentTime >= status.duration - 0.2) player.seekTo(0);
    player.play();
  };
  const progress = status.duration > 0 ? Math.min(1, status.currentTime / status.duration) : 0;
  if (status.error || timedOut) return (
    <View style={[styles.noMedia, { backgroundColor: colors.muted, borderColor: colors.border }]}>
      <Text style={[styles.noMediaText, { color: colors.mutedForeground }]}>{t('ex.audioError')}</Text>
      <Pressable accessibilityRole="button" onPress={() => {
        setTimedOut(false);
        setAttempt(value => value + 1);
        try { player.replace(uri); } catch { setTimedOut(true); }
      }} style={styles.retry}>
        <Text style={{ color: colors.primary, fontWeight: '700' }}>{t('common.retry')}</Text>
      </Pressable>
    </View>
  );
  return (
    <View style={[styles.audioRow, { flexDirection: row, backgroundColor: colors.accent }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={status.playing ? t('ex.audioPause') : t('ex.audioPlay')}
        onPress={toggle}
        disabled={!status.isLoaded}
        style={[styles.audioButton, { backgroundColor: colors.primary, opacity: status.isLoaded ? 1 : 0.5 }]}
      >
        {status.isLoaded
          ? <Feather name={status.playing ? 'pause' : 'play'} size={18} color={colors.primaryForeground} />
          : <ActivityIndicator color={colors.primaryForeground} size="small" />}
      </Pressable>
      <View style={{ flex: 1, gap: 6 }}>
        <Text style={[styles.audioTitle, { textAlign, color: colors.accentForeground }]}>{t('ex.audioTitle')}</Text>
        <View style={[styles.track, { flexDirection: row, backgroundColor: colors.card }]}>
          <View style={[styles.trackFill, { width: `${progress * 100}%`, backgroundColor: colors.primary }]} />
        </View>
      </View>
    </View>
  );
}

function Section({ icon, title, children }: { icon: React.ComponentProps<typeof Feather>['name']; title: string; children: React.ReactNode }) {
  useUiLanguage();
  const colors = useColors();
  const { row, textAlign } = useI18n();
  return (
    <View style={[styles.section, { borderTopColor: colors.border }]}>
      <View style={[styles.sectionHead, { flexDirection: row }]}>
        <Feather name={icon} size={15} color={colors.primary} />
        <Text style={[styles.sectionTitle, { textAlign, color: colors.foreground }]}>{title}</Text>
      </View>
      {children}
    </View>
  );
}

/** Scrollable guide body; reused inline in the library and inside ExerciseGuideModal. */
export function ExerciseGuideContent({ exercise: source, seatNote }: { exercise: LibraryExercise; seatNote?: string }) {
  useUiLanguage();
  const colors = useColors();
  const { t, language, row, textAlign, writingDirection, start } = useI18n();
  const exercise = localizeExercise(source, language);
  const media = resolveExerciseMedia(source.id, language);
  const [audioOnly, setAudioOnly] = useState(false);
  useEffect(() => setAudioOnly(false), [source.id, language]);
  const videoUri = audioOnly ? undefined : Platform.OS === 'web' ? media.webVideo ?? media.video : media.video;
  const audioUri = videoUri ? undefined : media.audio;
  const hold = isHoldExercise(source.id);
  // Body text direction follows the text's actual language (Arabic fallback stays RTL in English mode).
  const textRtl = exercise.textLanguage === 'ar';
  const bodyDir = { textAlign: textRtl ? 'right' : 'left', writingDirection: textRtl ? 'rtl' : 'ltr' } as const;
  const uiDir = { textAlign, writingDirection } as const;
  const text = [styles.body, bodyDir, { color: colors.mutedForeground }];
  const rowStyle = [styles.step, { flexDirection: textRtl ? 'row-reverse' as const : 'row' as const }];
  const sep = language === 'ar' ? tx('، ') : ', ';

  return (
    <View style={styles.content}>
      <View style={[styles.hero, { alignItems: start }]}>
        {language === 'ar' ? <Text style={[styles.english, { color: colors.mutedForeground }]}>{source.englishName}</Text> : null}
        <Text style={[styles.title, uiDir, { color: colors.foreground }]}>{exercise.name}</Text>
        <View style={[styles.chips, { flexDirection: row }]}>
          <Chip label={muscleLabel(source, language)} strong />
          <Chip label={exercise.target} strong />
          <Chip label={equipmentLabel(source, language)} />
          {source.level === 'advanced' ? <Chip label={t('ex.advanced')} /> : null}
        </View>
      </View>

      {language === 'en' && exercise.textLanguage === 'ar' ? (
        <View style={[styles.noMedia, { flexDirection: row, borderColor: colors.border, backgroundColor: colors.muted }]}>
          <Feather name="info" size={16} color={colors.mutedForeground} />
          <Text style={[styles.noMediaText, uiDir, { color: colors.mutedForeground }]}>{t('ex.noEnglishText')}</Text>
        </View>
      ) : null}

      {videoUri ? (
        <GuideVideo key={`v-${videoUri}`} uri={videoUri} poster={media.poster} onAudioFallback={media.audio ? () => setAudioOnly(true) : undefined} />
      ) : audioUri ? (
        <GuideAudio key={`a-${audioUri}`} uri={audioUri} />
      ) : (
        <View style={[styles.noMedia, { flexDirection: row, borderColor: colors.border, backgroundColor: colors.muted }]}>
          <Feather name={media.missingForLanguage ? 'volume-x' : 'file-text'} size={16} color={colors.mutedForeground} />
          <Text style={[styles.noMediaText, uiDir, { color: colors.mutedForeground }]}>
            {media.missingForLanguage ? t('ex.noEnglishMedia') : t('ex.noMedia')}
          </Text>
        </View>
      )}
      {videoUri || audioUri ? (
        <Text style={[styles.disclosure, uiDir, { color: colors.mutedForeground }]}>
          {videoUri ? (media.kind === 'steps' ? t('ex.discSteps') : t('ex.discMotion')) : t('ex.discAudio')} {t('ex.discTail')}
        </Text>
      ) : null}

      {seatNote ? (
        <View style={[styles.note, { flexDirection: row, backgroundColor: colors.accent }]}>
          <Feather name="bookmark" size={16} color={colors.accentForeground} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.noteLabel, uiDir, { color: colors.accentForeground }]}>{t('ex.yourSetting')}</Text>
            {/* user-authored: never translated */}
            <Text style={[styles.noteText, { textAlign: 'auto' as const, color: colors.accentForeground }]}>{seatNote}</Text>
          </View>
        </View>
      ) : null}

      <Section icon="crosshair" title={t('ex.target')}>
        <Text style={text}>{t('ex.primary', { v: exercise.target })}</Text>
        {exercise.secondary.length ? <Text style={text}>{t('ex.secondary', { v: exercise.secondary.join(sep) })}</Text> : null}
      </Section>
      <Section icon="tool" title={t('ex.setup')}>
        <Text style={text}>{exercise.setup}</Text>
      </Section>
      <Section icon="sliders" title={t('ex.seat')}>
        <Text style={text}>{exercise.seat}</Text>
        <Text style={[styles.small, uiDir, { color: colors.mutedForeground }]}>{t('ex.seatGuidance')}</Text>
      </Section>
      <Section icon="list" title={t('ex.steps')}>
        {exercise.steps.map((step, i) => (
          <View key={`${i}-${step}`} style={rowStyle}>
            <View style={[styles.stepNum, { backgroundColor: colors.secondary }]}>
              <Text style={[styles.stepNumText, { color: colors.secondaryForeground }]}>{i + 1}</Text>
            </View>
            <Text style={[text, { flex: 1 }]}>{step}</Text>
          </View>
        ))}
        {hold ? <Text style={[styles.small, uiDir, { color: colors.primary }]}>{t('ex.hold')}</Text> : null}
      </Section>
      <Section icon="alert-triangle" title={t('ex.mistakes')}>
        {exercise.mistakes.map((m, i) => (
          <View key={`${i}-${m}`} style={rowStyle}>
            <Feather name="x" size={14} color={colors.destructive} style={{ marginTop: 4 }} />
            <Text style={[text, { flex: 1 }]}>{m}</Text>
          </View>
        ))}
      </Section>
      <View style={[styles.safety, { flexDirection: row, borderColor: colors.carbs }]}>
        <Feather name="shield" size={15} color={colors.carbs} />
        <Text style={[styles.small, uiDir, { color: colors.foreground, flex: 1 }]}>{t('ex.safety')}</Text>
      </View>
      <Pressable
        accessibilityRole="link"
        onPress={() => { void Linking.openURL(source.sourceUrl); }}
        style={[styles.source, { flexDirection: row }]}
      >
        <Feather name="external-link" size={13} color={colors.mutedForeground} />
        <Text style={[styles.small, uiDir, { color: colors.mutedForeground, textDecorationLine: 'underline' }]}>
          {t('ex.source')}
        </Text>
      </Pressable>
    </View>
  );
}

function Chip({ label, strong }: { label: string; strong?: boolean }) {
  useUiLanguage();
  const colors = useColors();
  if (!label) return null;
  return (
    <View style={[styles.chip, { backgroundColor: strong ? colors.secondary : colors.muted }]}>
      <Text style={{ fontSize: 12, fontWeight: '700', color: strong ? colors.secondaryForeground : colors.mutedForeground }}>{label}</Text>
    </View>
  );
}

export function GuideHeader({ title, onClose, backIcon = false }: { title: string; onClose: () => void; backIcon?: boolean }) {
  useUiLanguage();
  const colors = useColors();
  const i = useI18n();
  return (
    <View style={[styles.header, { flexDirection: i.row, borderBottomColor: colors.border }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={backIcon ? i.t('common.back') : i.t('common.close')}
        onPress={onClose}
        hitSlop={8}
        style={[styles.closeBtn, { backgroundColor: colors.muted }]}
      >
        <Feather name={backIcon ? i.backIcon : 'x'} size={19} color={colors.foreground} />
      </Pressable>
      <Text style={[styles.headerTitle, { textAlign: i.textAlign, color: colors.foreground }]} numberOfLines={1}>{title}</Text>
    </View>
  );
}

export default function ExerciseGuideModal({
  libraryId,
  seatNote,
  onClose,
}: {
  libraryId: string | null;
  seatNote?: string;
  onClose: () => void;
}) {
  useUiLanguage();
  const colors = useColors();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const exercise = getLibraryExercise(libraryId);
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(!!exercise); }, [exercise]);
  return (
    <Modal visible={!!exercise} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
      <View style={[styles.modal, { backgroundColor: colors.background, paddingTop: Platform.OS === 'web' ? 24 : insets.top }]}>
        <GuideHeader title={t('ex.guideTitle')} onClose={onClose} />
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 40 }}>
          {exercise && mounted ? <ExerciseGuideContent exercise={exercise} seatNote={seatNote} /> : null}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modal: { flex: 1 },
  header: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1 },
  closeBtn: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, fontSize: 17, fontWeight: '800', textAlign: 'right' },
  content: { gap: 16 },
  hero: { alignItems: 'flex-end', gap: 6 },
  english: { fontSize: 12, letterSpacing: 0.4 },
  title: { fontSize: 26, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  chips: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  chip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20 },
  videoFrame: { width: '100%', aspectRatio: 16 / 9, borderRadius: 18, overflow: 'hidden' },
  videoOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', gap: 10 },
  overlayText: { fontSize: 13, fontWeight: '700' },
  retry: { minHeight: 44, paddingHorizontal: 18, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  audioRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12, padding: 12, borderRadius: 18 },
  audioButton: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  audioTitle: { fontSize: 13, fontWeight: '800', textAlign: 'right' },
  track: { height: 5, borderRadius: 3, overflow: 'hidden', flexDirection: 'row-reverse' },
  trackFill: { height: 5 },
  noMedia: { flexDirection: 'row-reverse', gap: 10, alignItems: 'center', padding: 14, borderRadius: 16, borderWidth: 1, borderStyle: 'dashed' },
  noMediaText: { flex: 1, fontSize: 12, lineHeight: 19, textAlign: 'right', writingDirection: 'rtl' },
  disclosure: { fontSize: 11, lineHeight: 17, textAlign: 'right', writingDirection: 'rtl', marginTop: -8 },
  note: { flexDirection: 'row-reverse', gap: 10, padding: 14, borderRadius: 16 },
  noteLabel: { fontSize: 11, fontWeight: '700', textAlign: 'right' },
  noteText: { fontSize: 15, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  section: { borderTopWidth: 1, paddingTop: 14, gap: 8 },
  sectionHead: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8 },
  sectionTitle: { fontSize: 15, fontWeight: '800', textAlign: 'right' },
  body: { fontSize: 14, lineHeight: 23, textAlign: 'right', writingDirection: 'rtl' },
  small: { fontSize: 12, lineHeight: 19, textAlign: 'right', writingDirection: 'rtl' },
  step: { flexDirection: 'row-reverse', gap: 10, alignItems: 'flex-start' },
  stepNum: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  stepNumText: { fontSize: 12, fontWeight: '800' },
  safety: { flexDirection: 'row-reverse', gap: 10, padding: 14, borderRadius: 16, borderWidth: 1 },
  source: { flexDirection: 'row-reverse', alignItems: 'center', gap: 6, minHeight: 44 },
});
