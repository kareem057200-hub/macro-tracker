'use no memo';
import { tx, useUiLanguage , logicalStyle} from '@/lib/i18n';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  StatusBar,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@/components/SafeFeather';
import palette from '@/constants/colors';

export const WELCOME_INTRO_KEY = 'makroz.welcomeIntro.v1';

type Slide = { image: number; kicker: string; title: string; body: string };

const SLIDES: Slide[] = [
  {
    image: require('@/assets/images/intro-meals.jpg'),
    get kicker() { return tx('وجباتك اليومية'); },
    get title() { return tx('سجّل أكلك بثواني'); },
    get body() { return tx('امسح المنتج أو ابحث عنه أو أضفه يدويًا، وتابع السعرات والبروتين والكارب والدهون لحظة بلحظة.'); },
  },
  {
    image: require('@/assets/images/intro-training.jpg'),
    get kicker() { return tx('ماء وتمارين'); },
    get title() { return tx('عادات صغيرة، أثر كبير'); },
    get body() { return tx('تابع شرب الماء، وسجّل تمارينك وجلساتك، واسأل المستشار متى ما احتجت رأي سريع.'); },
  },
  {
    image: require('@/assets/images/intro-progress.jpg'),
    get kicker() { return tx('تقدّمك'); },
    get title() { return tx('شوف الفرق مع الوقت'); },
    get body() { return tx('سجلك اليومي وقياسات جسمك في مكان واحد. بعدها نجهز أهدافك حسب بياناتك الشخصية.'); },
  },
];

type Status = 'loading' | 'show' | 'hidden';

export function WelcomeIntro() {
  useUiLanguage();
  const pathname = usePathname() ?? '';
  const onAuthRoute = /^\/?(sign-in|sign-up|forgot-password)/.test(pathname.replace(/^\/\(auth\)/, ''));
  const [status, setStatus] = useState<Status>('loading');
  const [readFailed, setReadFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(WELCOME_INTRO_KEY)
      .then((v) => alive && setStatus(v ? 'hidden' : 'show'))
      .catch(() => {
        if (!alive) return;
        setReadFailed(true);
        setStatus('show');
      });
    return () => {
      alive = false;
    };
  }, []);

  if (status !== 'show' || onAuthRoute) return null;
  return <IntroModal readFailed={readFailed} onDone={() => setStatus('hidden')} />;
}

function IntroModal({ readFailed, onDone }: { readFailed: boolean; onDone: () => void }) {
  useUiLanguage();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [index, setIndex] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const anim = useRef(new Animated.Value(1)).current;
  const dir = useRef(1);

  const compact = height < 700;
  const lightPalette = palette.themes.forest.light;
  const colors = {
    background: lightPalette.background,
    card: lightPalette.card,
    foreground: lightPalette.foreground,
    mutedForeground: lightPalette.mutedForeground,
    primary: lightPalette.primary,
    primaryForeground: lightPalette.primaryForeground,
    protein: lightPalette.protein,
    border: lightPalette.border,
    muted: lightPalette.muted,
  };
  const webTop = Platform.OS === 'web' ? 67 : 0;
  const webBottom = Platform.OS === 'web' ? 34 : 0;
  const imageH = Math.min(height * (compact ? 0.36 : 0.44), width * 1.1);
  const last = index === SLIDES.length - 1;
  const slide = SLIDES[index];

  useEffect(() => {
    anim.setValue(0);
    Animated.timing(anim, {
      toValue: 1,
      duration: 420,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    }).start();
    AccessibilityInfo.announceForAccessibility?.(tx('{0} من {1}. {2}', index + 1, SLIDES.length, slide.title));
  }, [index, anim, slide.title]);

  const go = (next: number) => {
    if (next < 0 || next >= SLIDES.length) return;
    dir.current = next > index ? 1 : -1;
    setIndex(next);
  };

  const finish = useCallback(async () => {
    setSaving(true);
    setSaveError(false);
    try {
      await AsyncStorage.setItem(WELCOME_INTRO_KEY, JSON.stringify({ doneAt: Date.now() }));
      onDone();
    } catch {
      setSaveError(true);
    } finally {
      setSaving(false);
    }
  }, [onDone]);

  // RTL: content enters from the left when moving forward.
  const translateX = anim.interpolate({ inputRange: [0, 1], outputRange: [-28 * dir.current, 0] });
  const imgScale = anim.interpolate({ inputRange: [0, 1], outputRange: [1.06, 1] });

  return (
    <Modal visible animationType="fade" presentationStyle="fullScreen" statusBarTranslucent onRequestClose={() => (index > 0 ? go(index - 1) : undefined)}>
      <View style={logicalStyle([styles.root, { backgroundColor: colors.background }])}>
        <StatusBar barStyle="dark-content" backgroundColor={colors.background} />
        <View style={logicalStyle([styles.hero, { height: imageH + insets.top + webTop }])}>
          <Animated.View style={logicalStyle([StyleSheet.absoluteFill, { opacity: anim, transform: [{ scale: imgScale }] }])}>
            <Image source={slide.image} style={logicalStyle(styles.heroImg)} resizeMode="cover" accessibilityIgnoresInvertColors accessible accessibilityLabel={slide.kicker} />
          </Animated.View>
          <View style={logicalStyle([styles.heroFade, { backgroundColor: colors.background }])} />
          <View style={logicalStyle([styles.topBar, { top: insets.top + webTop + 8 }])}>
            {!last ? (
              <Pressable
                onPress={finish}
                disabled={saving}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={tx('تخطي المقدمة')}
                testID="intro-skip"
                style={logicalStyle(({ pressed }) => [styles.skip, { backgroundColor: colors.card, opacity: pressed ? 0.7 : 0.92 }])}
              >
                <Text style={logicalStyle([styles.skipText, { color: colors.foreground }])}>{tx('تخطي')}</Text>
              </Pressable>
            ) : <View />}
            <View style={logicalStyle([styles.brand, { backgroundColor: colors.card }])}>
              <Text style={logicalStyle([styles.brandText, { color: colors.primary }])}>{tx('ماكروز')}</Text>
            </View>
          </View>
        </View>

        <View style={logicalStyle([styles.body, { paddingBottom: insets.bottom + webBottom + 16 }])}>
          <Animated.View style={logicalStyle({ opacity: anim, transform: [{ translateX }] })}>
            <Text style={logicalStyle([styles.kicker, { color: colors.protein }])}>
              {tx('{0} من {1}  ·  {2}', index + 1, SLIDES.length, slide.kicker)}
            </Text>
            <Text style={logicalStyle([styles.title, compact && styles.titleCompact, { color: colors.foreground }])} accessibilityRole="header">
              {slide.title}
            </Text>
            <Text style={logicalStyle([styles.text, compact && styles.textCompact, { color: colors.mutedForeground }])}>{slide.body}</Text>
          </Animated.View>

          <View style={logicalStyle({ flex: 1 })} />

          {(readFailed || saveError) && (
            <View style={logicalStyle([styles.notice, { backgroundColor: colors.muted, borderColor: colors.border }])} accessibilityLiveRegion="polite">
              <Text style={logicalStyle([styles.noticeText, { color: colors.foreground }])}>
                {saveError
                  ? tx('ما قدرنا نحفظ إنك شفت المقدمة على هذا الجهاز. جرّب مرة ثانية أو كمّل الآن وقد تظهر لك مرة أخرى.')
                  : tx('تعذّر قراءة إعدادات الجهاز، لذلك نعرض المقدمة احتياطًا.')}
              </Text>
              {saveError && (
                <View style={logicalStyle(styles.noticeRow)}>
                  <Pressable onPress={finish} accessibilityRole="button" style={logicalStyle([styles.noticeBtn, { borderColor: colors.primary }])} testID="intro-retry">
                    <Text style={logicalStyle([styles.noticeBtnText, { color: colors.primary }])}>{tx('إعادة المحاولة')}</Text>
                  </Pressable>
                  <Pressable onPress={onDone} accessibilityRole="button" style={logicalStyle([styles.noticeBtn, { borderColor: colors.border }])} testID="intro-continue">
                    <Text style={logicalStyle([styles.noticeBtnText, { color: colors.foreground }])}>{tx('كمّل بدون حفظ')}</Text>
                  </Pressable>
                </View>
              )}
            </View>
          )}

          <View style={logicalStyle(styles.dots)} accessible accessibilityRole="progressbar" accessibilityLabel={tx('الخطوة {0} من {1}', index + 1, SLIDES.length)}>
            {SLIDES.map((_, i) => (
              <View
                key={i}
                style={logicalStyle([
                  styles.dot,
                  { backgroundColor: i === index ? colors.primary : colors.border, width: i === index ? 28 : 8 },
                ])}
              />
            ))}
          </View>

          <View style={logicalStyle(styles.actions)}>
            <Pressable
              onPress={last ? finish : () => go(index + 1)}
              disabled={saving}
              accessibilityRole="button"
              accessibilityLabel={last ? tx('ابدأ استخدام التطبيق') : tx('التالي')}
              testID={last ? 'intro-start' : 'intro-next'}
              style={logicalStyle(({ pressed }) => [styles.primary, { backgroundColor: colors.primary, transform: [{ scale: pressed ? 0.98 : 1 }] }])}
            >
              {saving ? (
                <ActivityIndicator color={colors.primaryForeground} />
              ) : (
                <>
                  <Text style={logicalStyle([styles.primaryText, { color: colors.primaryForeground }])}>{last ? tx('يلا نبدأ') : tx('التالي')}</Text>
                  <Feather name="arrow-left" size={20} color={colors.primaryForeground} />
                </>
              )}
            </Pressable>
            {index > 0 && (
              <Pressable
                onPress={() => go(index - 1)}
                disabled={saving}
                accessibilityRole="button"
                accessibilityLabel={tx('السابق')}
                testID="intro-prev"
                style={logicalStyle(({ pressed }) => [styles.secondary, { borderColor: colors.border, backgroundColor: pressed ? colors.muted : colors.card }])}
              >
                <Feather name="arrow-right" size={20} color={colors.foreground} />
              </Pressable>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const rtl = { writingDirection: 'rtl' as const, textAlign: 'right' as const };

const styles = StyleSheet.create({
  root: { flex: 1 },
  hero: { width: '100%', overflow: 'hidden' },
  heroImg: { width: '100%', height: '100%' },
  heroFade: { position: 'absolute', left: 0, right: 0, bottom: -1, height: 32, borderTopLeftRadius: 30, borderTopRightRadius: 30 },
  topBar: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  skip: { minHeight: 44, minWidth: 64, paddingHorizontal: 16, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  skipText: { fontFamily: 'Inter_600SemiBold', fontSize: 15 },
  brand: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18, opacity: 0.92 },
  brandText: { fontFamily: 'Inter_700Bold', fontSize: 16 },
  body: { flex: 1, paddingHorizontal: 24, paddingTop: 8 },
  kicker: { ...rtl, fontFamily: 'Inter_600SemiBold', fontSize: 13, marginBottom: 10 },
  title: { ...rtl, fontFamily: 'Inter_700Bold', fontSize: 28, lineHeight: 40, marginBottom: 10 },
  titleCompact: { fontSize: 23, lineHeight: 34 },
  text: { ...rtl, fontFamily: 'Inter_400Regular', fontSize: 16, lineHeight: 27 },
  textCompact: { fontSize: 15, lineHeight: 24 },
  notice: { borderWidth: 1, borderRadius: 14, padding: 12, marginBottom: 12 },
  noticeText: { ...rtl, fontFamily: 'Inter_500Medium', fontSize: 13, lineHeight: 20 },
  noticeRow: { flexDirection: 'row-reverse', gap: 8, marginTop: 10 },
  noticeBtn: { flex: 1, minHeight: 44, borderWidth: 1, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  noticeBtnText: { fontFamily: 'Inter_600SemiBold', fontSize: 14 },
  dots: { flexDirection: 'row-reverse', gap: 6, marginBottom: 18, alignSelf: 'flex-end' },
  dot: { height: 8, borderRadius: 4 },
  actions: { flexDirection: 'row-reverse', gap: 10 },
  primary: { flex: 1, minHeight: 56, borderRadius: 18, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 10 },
  primaryText: { fontFamily: 'Inter_700Bold', fontSize: 17 },
  secondary: { width: 56, minHeight: 56, borderRadius: 18, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
