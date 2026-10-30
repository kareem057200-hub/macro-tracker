import { Feather } from '@/components/SafeFeather';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  useRegisterPushDevice,
  useUnregisterPushDevice,
} from '@workspace/api-client-react';
import { useAuth, useClerk, useUser } from '@clerk/expo';
import Constants from 'expo-constants';
import * as Haptics from 'expo-haptics';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';
import {
  ActionButton,
  Card,
  Field,
  Heading,
  MacroBar,
  Page,
  SectionTitle,
} from '@/components/MacroUI';
import { todayKey, useMacro, type BodyMeasurements, type WeightEntry } from '@/context/MacroContext';
import { bmiCategory, calculateBmi, isPersonalProfile } from '@/lib/nutrition-calculations';
import { RemoteContentCard } from '@/components/RemoteContentCard';
import { MeasurementGuide } from '@/components/MeasurementGuide';
import { useColors } from '@/hooks/useColors';
import { parseDecimalInput } from '@/lib/number-input';

function dateLabel(date: string, options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) {
  return new Date(`${date}T12:00:00`).toLocaleDateString('ar-SA', options);
}

function measurementSummary(measurements: BodyMeasurements) {
  return [
    { label: 'خصر', value: measurements.waist },
    { label: 'ورك', value: measurements.hips },
    { label: 'صدر', value: measurements.chest },
    { label: 'ذراع', value: measurements.arm },
  ]
    .filter((item) => item.value !== undefined)
    .map((item) => `${item.label} ${item.value} سم`)
    .join(' · ');
}

function WeightTrend({ entries, width, color, muted }: {
  entries: WeightEntry[];
  width: number;
  color: string;
  muted: string;
}) {
  const height = 160;
  const padding = 22;
  const values = entries.map((entry) => entry.kilograms);
  const min = values.length ? Math.min(...values) - 1 : 0;
  const max = values.length ? Math.max(...values) + 1 : 1;
  const range = Math.max(max - min, 1);
  const points = entries.map((entry, index) => ({
    x: entries.length < 2
      ? width / 2
      : padding + (index / (entries.length - 1)) * (width - padding * 2),
    y: height - padding - ((entry.kilograms - min) / range) * (height - padding * 2),
  }));

  if (entries.length === 0) {
    return (
      <View style={[styles.chartEmpty, { height: 125 }]}>
        <Feather name="trending-down" size={22} color={muted} />
        <Text style={[styles.chartEmptyText, { color: muted }]}>بعد تسجيل وزنك، سيظهر اتجاه التغيّر هنا</Text>
      </View>
    );
  }

  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      {[0.2, 0.5, 0.8].map((fraction) => {
        const y = padding + fraction * (height - padding * 2);
        return <Line key={fraction} x1={padding} y1={y} x2={width - padding} y2={y} stroke={muted} strokeWidth={1} />;
      })}
      {points.length > 1 ? (
        <Polyline
          points={points.map((point) => `${point.x},${point.y}`).join(' ')}
          fill="none"
          stroke={color}
          strokeWidth={3}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : null}
      {points.map((point, index) => (
        <Circle key={entries[index].id} cx={point.x} cy={point.y} r={5} fill={color} />
      ))}
      <SvgText x={padding} y={height - 4} fill={muted} fontSize={10} textAnchor="start">
        {dateLabel(entries[0].date)}
      </SvgText>
      {entries.length > 1 ? (
        <SvgText x={width - padding} y={height - 4} fill={muted} fontSize={10} textAnchor="end">
          {dateLabel(entries[entries.length - 1].date)}
        </SvgText>
      ) : null}
    </Svg>
  );
}

export default function ProgressScreen() {
  const colors = useColors();
  const { width: windowWidth } = useWindowDimensions();
  const registerPushDevice = useRegisterPushDevice();
  const unregisterPushDevice = useUnregisterPushDevice();
  const {
    goals,
    entries,
    updateGoals,
    ready,
    weightLogs,
    addWeight,
    bodyLogs,
    addMeasurements,
    waterLogs,
    waterGoal,
    addWater,
    setWaterGoal,
    personalProfile,
    syncStatus,
    syncFailureStage,
    retrySync,
  } = useMacro();
  const { isSignedIn } = useAuth();
  const { user } = useUser();
  const { signOut } = useClerk();
  const [calories, setCalories] = useState(`${goals.calories}`);
  const [proteinGoal, setProteinGoal] = useState(`${goals.protein}`);
  const [carbsGoal, setCarbsGoal] = useState(`${goals.carbs}`);
  const [fatGoal, setFatGoal] = useState(`${goals.fat}`);
  const [weightInput, setWeightInput] = useState('');
  const [waterGoalInput, setWaterGoalInput] = useState(`${waterGoal}`);
  const [waist, setWaist] = useState('');
  const [hips, setHips] = useState('');
  const [chest, setChest] = useState('');
  const [arm, setArm] = useState('');
  const [savedNotice, setSavedNotice] = useState('');
  const [inputError, setInputError] = useState<{ section: 'weight' | 'water' | 'goals'; message: string } | null>(null);
  const reportInvalid = (section: 'weight' | 'water' | 'goals', title: string, message: string) => {
    setInputError({ section, message });
    if (Platform.OS !== 'web') Alert.alert(title, message);
  };
  const [pushToken, setPushToken] = useState<string | null>(null);
  const [pushLoaded, setPushLoaded] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const currentWater = waterLogs[todayKey()] ?? 0;
  const scrollRef = useRef<any>(null);
  const sectionY = useRef<Record<'weight' | 'water' | 'goals', number>>({ weight: 0, water: 0, goals: 0 });
  const recordY = (key: 'weight' | 'water' | 'goals') => (e: { nativeEvent: { layout: { y: number } } }) => {
    sectionY.current[key] = e.nativeEvent.layout.y;
  };
  const jumpTo = (key: 'weight' | 'water' | 'goals') => {
    scrollRef.current?.scrollTo?.({ y: Math.max(sectionY.current[key] - 12, 0), animated: true });
  };
  const sortedWeights = useMemo(
    () => [...weightLogs].sort((a, b) => a.date.localeCompare(b.date)).slice(-8),
    [weightLogs],
  );
  const latestWeight = sortedWeights.at(-1);
  const previousWeight = sortedWeights.at(-2);
  const profileWeight = latestWeight?.kilograms ?? personalProfile?.currentWeightKg;
  const profileBmi = personalProfile && profileWeight &&
    isPersonalProfile({ ...personalProfile, currentWeightKg: profileWeight })
    ? calculateBmi(profileWeight, personalProfile.heightCm)
    : null;
  const weightDelta = latestWeight && previousWeight
    ? latestWeight.kilograms - previousWeight.kilograms
    : null;
  const latestBody = bodyLogs[0];
  useEffect(() => {
    AsyncStorage.getItem('macro-opted-in-push-token-v1')
      .then(setPushToken)
      .catch(() => setPushToken(null))
      .finally(() => setPushLoaded(true));
  }, []);

  const enablePushNotifications = async () => {
    if (Platform.OS === 'web') {
      Alert.alert('استخدم نسخة الجوال', 'تفعيل الإشعارات متاح من نسخة التطبيق المثبتة على الهاتف.');
      return;
    }
    const projectId = Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId;
    if (!projectId) {
      Alert.alert(
        'الإشعارات غير جاهزة لهذه النسخة',
        'تحتاج الإشعارات إلى نسخة جوال مرتبطة بمشروع Expo. لن نطلب إذن الإشعارات قبل إعداد النسخة.',
      );
      return;
    }

    setPushBusy(true);
    try {
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('default', {
          name: 'إشعارات ماكروز',
          importance: Notifications.AndroidImportance.HIGH,
          vibrationPattern: [0, 250, 250, 250],
        });
      }
      const currentPermission = await Notifications.getPermissionsAsync();
      const permission = currentPermission.granted
        ? currentPermission
        : await Notifications.requestPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('الإشعارات متوقفة', 'فعّل إذن الإشعارات من إعدادات الهاتف إذا رغبت باستقبال الرسائل.');
        return;
      }
      const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
      await registerPushDevice.mutateAsync({
        data: { token, platform: Platform.OS === 'ios' ? 'ios' : 'android' },
      });
      await AsyncStorage.setItem('macro-opted-in-push-token-v1', token);
      setPushToken(token);
      Alert.alert('تم تفعيل الإشعارات', 'سيصلك تنبيه عند إرسال رسالة جديدة لمستخدمي التطبيق.');
    } catch {
      Alert.alert('تعذر تفعيل الإشعارات', 'تحقق من اتصال الإنترنت ثم حاول مرة أخرى.');
    } finally {
      setPushBusy(false);
    }
  };

  const disablePushNotifications = async () => {
    if (!pushToken) return;
    setPushBusy(true);
    try {
      await unregisterPushDevice.mutateAsync({ data: { token: pushToken } });
      await AsyncStorage.removeItem('macro-opted-in-push-token-v1');
      setPushToken(null);
    } catch {
      Alert.alert('تعذر إيقاف الإشعارات', 'لم يتم إلغاء تسجيل هذا الجهاز. تحقق من الاتصال وحاول مرة أخرى.');
    } finally {
      setPushBusy(false);
    }
  };
  const todayEntries = entries.filter((entry) => entry.date === todayKey());
  const todayMacros = todayEntries.reduce(
    (totals, entry) => ({
      protein: totals.protein + entry.protein,
      carbs: totals.carbs + entry.carbs,
      fat: totals.fat + entry.fat,
    }),
    { protein: 0, carbs: 0, fat: 0 },
  );
  const chartWidth = Math.max(245, Math.min(windowWidth - 82, 460));

  useEffect(() => {
    if (!ready) return;
    setCalories(`${goals.calories}`);
    setProteinGoal(`${goals.protein}`);
    setCarbsGoal(`${goals.carbs}`);
    setFatGoal(`${goals.fat}`);
    setWaterGoalInput(`${waterGoal}`);
    const latest = bodyLogs[0]?.measurements;
    if (latest) {
      setWaist(latest.waist ? `${latest.waist}` : '');
      setHips(latest.hips ? `${latest.hips}` : '');
      setChest(latest.chest ? `${latest.chest}` : '');
      setArm(latest.arm ? `${latest.arm}` : '');
    }
  }, [ready, goals, waterGoal, bodyLogs]);

  const saveWeight = () => {
    const value = parseDecimalInput(weightInput) ?? Number.NaN;
    if (!Number.isFinite(value) || value < 20 || value > 500) {
      reportInvalid('weight', 'تحقق من الوزن', 'أدخل وزنًا بالكيلوغرام بين 20 و500.');
      return;
    }
    setInputError(null);
    addWeight(Math.round(value * 10) / 10);
    setSavedNotice('تم تسجيل الوزن؛ جارٍ حفظه. تابع حالة المزامنة أعلى الشاشة.');
    setWeightInput('');
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const saveMeasurements = () => {
    const entries: [keyof BodyMeasurements, string][] = [
      ['waist', waist],
      ['hips', hips],
      ['chest', chest],
      ['arm', arm],
    ];
    const next: BodyMeasurements = {};
    for (const [key, raw] of entries) {
      if (!raw.trim()) continue;
      const value = parseDecimalInput(raw) ?? Number.NaN;
      if (!Number.isFinite(value) || value < 10 || value > 250) {
        Alert.alert('تحقق من القياسات', 'أدخل قياسات بالسنتيمتر بين 10 و250.');
        return;
      }
      next[key] = Math.round(value * 10) / 10;
    }
    if (Object.keys(next).length === 0) {
      Alert.alert('أدخل قياسًا واحدًا على الأقل', 'يمكنك تسجيل المتوفر وترك بقية الخانات فارغة.');
      return;
    }
    addMeasurements(next);
    setSavedNotice('تم تعديل القياسات؛ جارٍ حفظها. تابع حالة الحفظ أعلى الشاشة.');
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const saveWaterTarget = () => {
    const value = parseDecimalInput(waterGoalInput) ?? Number.NaN;
    if (!Number.isFinite(value) || value < 250 || value > 10000) {
      reportInvalid('water', 'تحقق من هدف الماء', 'أدخل هدفًا بين 250 و10000 ملليلتر.');
      return;
    }
    setInputError(null);
    setWaterGoal(Math.round(value / 50) * 50);
    setSavedNotice('تم تعديل هدف شرب الماء؛ جارٍ حفظه.');
  };

  const saveNutritionGoals = () => {
    const values = [calories, proteinGoal, carbsGoal, fatGoal].map((raw) => parseDecimalInput(raw) ?? Number.NaN);
    if (values.some((value) => !Number.isFinite(value) || value <= 0 || value > 10000)) {
      reportInvalid('goals', 'تحقق من الأرقام', 'أدخل أهدافًا أكبر من صفر وأقل من 10000.');
      return;
    }
    setInputError(null);
    updateGoals({
      calories: values[0],
      protein: values[1],
      carbs: values[2],
      fat: values[3],
    });
    setSavedNotice('تم تعديل أهداف التغذية؛ جارٍ حفظها.');
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const quickWater = (amount: number) => {
    addWater(amount);
    Haptics.selectionAsync();
  };

  const waterProgress = Math.min(currentWater / Math.max(waterGoal, 1), 1);
  const bodyFields = [
    { label: 'محيط الخصر (سم)', value: waist, change: setWaist },
    { label: 'محيط الورك (سم)', value: hips, change: setHips },
    { label: 'محيط الصدر (سم)', value: chest, change: setChest },
    { label: 'محيط الذراع (سم)', value: arm, change: setArm },
  ];
  const bodySummary = [
    { label: 'الخصر', value: latestBody?.measurements.waist },
    { label: 'الورك', value: latestBody?.measurements.hips },
    { label: 'الصدر', value: latestBody?.measurements.chest },
    { label: 'الذراع', value: latestBody?.measurements.arm },
  ].filter((item) => item.value !== undefined);
  const accountEmail = user?.primaryEmailAddress?.emailAddress
    ?? user?.emailAddresses[0]?.emailAddress
    ?? '';
  const syncFailureLabel = syncFailureStage === 'local-save'
    ? 'حفظ البيانات على الجهاز'
    : syncFailureStage === 'account-read'
      ? 'قراءة بيانات الحساب'
      : syncFailureStage === 'account-data'
        ? 'فحص بيانات الحساب'
        : syncFailureStage === 'local-backup'
          ? 'حفظ نسخة الحماية على الجهاز'
          : syncFailureStage === 'account-write'
            ? 'إرسال التعديلات إلى الحساب'
            : syncFailureStage === 'account-response'
              ? 'تأكيد استجابة الحساب'
              : syncFailureStage === 'account-conflict'
                ? 'حل تعارض التعديلات'
                : 'الاتصال بالحساب';
  const syncLabel = syncStatus === 'syncing'
    ? 'جارٍ مزامنة بياناتك'
    : syncStatus === 'synced'
      ? 'بياناتك محفوظة في حسابك'
      : syncStatus === 'error'
        ? `تعذرت المزامنة أثناء ${syncFailureLabel}؛ لم نحذف بيانات الجهاز`
        : 'البيانات على هذا الجهاز فقط وغير مزامنة';

  const confirmSignOut = () => {
    Alert.alert(
      'تسجيل الخروج',
      syncStatus === 'synced'
        ? 'ما تمت مزامنته يبقى في حسابك. صور التقدم محلية على هذا الجهاز ولا تُرفع إلى الحساب.'
        : 'لديك تعديلات لم تتم مزامنتها؛ تبقى على هذا الجهاز فقط وقد لا تظهر في حسابك. صور التقدم محلية على هذا الجهاز ولا تُرفع إلى الحساب.',
      [
        { text: 'إلغاء', style: 'cancel' },
        { text: 'تسجيل الخروج', style: 'destructive', onPress: () => { void signOut(); } },
      ],
    );
  };

  return (
    <Page keyboardAware scrollRef={scrollRef}>
      <Heading title="ملفك الشخصي" subtitle="وزنك وأهدافك اليومية وعاداتك في مكان واحد" />

      <RemoteContentCard />

      <Card style={styles.summaryCard}>
        <View style={styles.summaryHead}>
          <Text style={[styles.cardTitle, { color: colors.foreground }]}>أهدافك اليومية</Text>
          <Text style={[styles.cardSubtitle, { color: colors.mutedForeground }]}>الأهداف وليست ما استهلكته اليوم</Text>
        </View>
        <View style={styles.summaryGrid}>
          {([
            { key: 'weight', id: 'weight', label: 'الوزن الحالي', value: ready && profileWeight ? `${profileWeight.toFixed(1)} كغ` : '—', icon: 'trending-up' },
            { key: 'goals', id: 'calories', label: 'السعرات اليومية', value: ready ? `${goals.calories} سعرة` : '—', icon: 'zap' },
            { key: 'goals', id: 'protein', label: 'البروتين', value: ready ? `${goals.protein} غ` : '—', icon: 'target' },
            { key: 'goals', id: 'carbs', label: 'الكارب', value: ready ? `${goals.carbs} غ` : '—', icon: 'target' },
            { key: 'goals', id: 'fat', label: 'الدهون', value: ready ? `${goals.fat} غ` : '—', icon: 'target' },
            { key: 'water', id: 'water', label: 'هدف الماء', value: ready ? `${waterGoal.toLocaleString('ar-SA')} مل` : '—', icon: 'droplet' },
          ] as const).map((item) => (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityLabel={`تعديل ${item.label}: ${item.value}`}
              onPress={() => jumpTo(item.key)}
              testID={`summary-edit-${item.id}`}
              style={({ pressed }) => [styles.summaryTile, { backgroundColor: colors.secondary, opacity: pressed ? 0.75 : 1 }]}
            >
              <View style={styles.summaryTileTop}>
                <Feather name={item.icon} size={13} color={colors.primary} />
                <Text style={[styles.summaryLabel, { color: colors.mutedForeground }]} numberOfLines={1}>{item.label}</Text>
              </View>
              <Text style={[styles.summaryValue, { color: colors.secondaryForeground }]} numberOfLines={1} testID={`summary-value-${item.id}`}>{item.value}</Text>
              <View style={styles.summaryEdit}>
                <Feather name="edit-2" size={11} color={colors.primary} />
                <Text style={[styles.summaryEditText, { color: colors.primary }]}>تعديل</Text>
              </View>
            </Pressable>
          ))}
        </View>
        <Text style={[styles.cardSubtitle, { color: colors.mutedForeground, textAlign: 'right' }]}>
          تسجيل وزن جديد لا يغيّر أهداف السعرات والماكروز تلقائيًا.
        </Text>
      </Card>

      <Card style={styles.accountCard}>
        <View style={styles.cardHeader}>
          <View style={[styles.headerIcon, { backgroundColor: colors.secondary }]}>
            <Feather name="cloud" size={18} color={colors.primary} />
          </View>
          <View style={styles.headerCopy}>
            <Text style={[styles.cardTitle, { color: colors.foreground }]}>حسابك ومزامنة بياناتك</Text>
            <Text style={[styles.cardSubtitle, { color: colors.mutedForeground }]}>
              استعد سجلك عند تسجيل الدخول من جوال آخر
            </Text>
          </View>
        </View>

        {isSignedIn ? (
          <>
            <Text style={[styles.accountEmail, { color: colors.foreground }]}>{accountEmail || 'حسابك متصل'}</Text>
            <View style={styles.syncStatusRow}>
              <Feather
                name={syncStatus === 'synced' ? 'check-circle' : syncStatus === 'error' ? 'alert-circle' : syncStatus === 'syncing' ? 'refresh-cw' : 'smartphone'}
                size={16}
                color={syncStatus === 'error' ? '#B42318' : colors.primary}
              />
              <Text style={[styles.cardSubtitle, { color: syncStatus === 'error' ? '#B42318' : colors.mutedForeground }]}>
                {syncLabel}
              </Text>
            </View>
            <Text style={[styles.accountPrivacy, { color: colors.mutedForeground }]}>
              تتم مزامنة الوجبات والأهداف والوزن والمقاسات والماء والتمارين. صور التقدم تبقى على هذا الجهاز.
            </Text>
            <View style={styles.accountActions}>
              <Pressable
                accessibilityRole="button"
                onPress={retrySync}
                style={[styles.accountAction, { backgroundColor: colors.secondary }]}
                testID="retry-account-sync"
              >
                <Feather name="refresh-cw" size={15} color={colors.secondaryForeground} />
                <Text style={[styles.accountActionText, { color: colors.secondaryForeground }]}>مزامنة الآن</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={confirmSignOut}
                style={[styles.accountAction, { borderColor: colors.border }]}
                testID="sign-out"
              >
                <Feather name="log-out" size={15} color={colors.foreground} />
                <Text style={[styles.accountActionText, { color: colors.foreground }]}>تسجيل الخروج</Text>
              </Pressable>
            </View>
          </>
        ) : (
          <>
            <Text style={[styles.accountPrivacy, { color: colors.mutedForeground }]}>
              أنشئ حسابًا بالبريد وكلمة المرور أو تابع باستخدام Google لنسخ بياناتك واستعادتها على جهاز آخر.
            </Text>
            <View style={styles.accountActions}>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push('/sign-up')}
                style={[styles.accountAction, { backgroundColor: colors.primary }]}
                testID="create-account"
              >
                <Feather name="user-plus" size={15} color={colors.primaryForeground} />
                <Text style={[styles.accountActionText, { color: colors.primaryForeground }]}>إنشاء حساب</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push('/sign-in')}
                style={[styles.accountAction, { borderColor: colors.border }]}
                testID="open-sign-in"
              >
                <Feather name="log-in" size={15} color={colors.foreground} />
                <Text style={[styles.accountActionText, { color: colors.foreground }]}>تسجيل الدخول</Text>
              </Pressable>
            </View>
          </>
        )}
      </Card>

      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/subscription')}
        style={[styles.accountCard, { flexDirection: 'row-reverse', alignItems: 'center', padding: 16, borderRadius: 18, backgroundColor: colors.secondary, marginBottom: 14 }]}
        testID="open-subscription"
      >
        <Feather name="award" size={18} color={colors.primary} />
        <Text style={[styles.cardTitle, { flex: 1, color: colors.secondaryForeground }]}>ماكروز برو والاشتراك</Text>
        <Feather name="chevron-left" size={18} color={colors.secondaryForeground} />
      </Pressable>

      {personalProfile && !isPersonalProfile(personalProfile) ? (
        <Card style={styles.profileCard}>
          <Text style={[styles.cardTitle, { color: colors.foreground }]}>راجع بيانات ملفك الصحي</Text>
          <Text style={[styles.cardSubtitle, { color: colors.mutedForeground }]}>
            احتفظنا ببياناتك القديمة، لكن إحدى القيم خارج نطاق الحسابات الصحية المدعوم. صحّحها قبل حساب أهداف غذائية جديدة؛ هذا لا يمنع مزامنة سجلك.
          </Text>
          <ActionButton
            title="تصحيح بيانات الملف الصحي"
            onPress={() => router.push({ pathname: '/profile-setup', params: { returnTo: 'profile' } })}
            testID="correct-health-profile"
          />
        </Card>
      ) : personalProfile && profileBmi !== null ? (
        <Card style={styles.profileCard}>
          <View style={styles.cardHeader}>
            <View style={[styles.headerIcon, { backgroundColor: colors.accent }]}>
              <Feather name="user" size={18} color={colors.accentForeground} />
            </View>
            <View style={styles.headerCopy}>
              <Text style={[styles.cardTitle, { color: colors.foreground }]}>ملفك الصحي</Text>
              <Text style={[styles.cardSubtitle, { color: colors.mutedForeground }]}>
                العمر {personalProfile.age} سنة · الطول {personalProfile.heightCm} سم
              </Text>
            </View>
          </View>
          <View style={styles.profileStats}>
            <View style={[styles.profileStat, { backgroundColor: colors.secondary }]}>
              <Text style={[styles.profileStatValue, { color: colors.secondaryForeground }]}>{profileWeight?.toFixed(1)} كغ</Text>
              <Text style={[styles.profileStatLabel, { color: colors.mutedForeground }]}>الوزن الحالي</Text>
            </View>
            <View style={[styles.profileStat, { backgroundColor: colors.accent }]}>
              <Text style={[styles.profileStatValue, { color: colors.accentForeground }]}>{profileBmi.toFixed(1)}</Text>
              <Text style={[styles.profileStatLabel, { color: colors.mutedForeground }]}>BMI · {bmiCategory(profileBmi, personalProfile.age)}</Text>
            </View>
            <View style={[styles.profileStat, { backgroundColor: colors.muted }]}>
              <Text style={[styles.profileStatValue, { color: colors.foreground }]}>
                {personalProfile.targetWeightKg ? `${personalProfile.targetWeightKg} كغ` : '—'}
              </Text>
              <Text style={[styles.profileStatLabel, { color: colors.mutedForeground }]}>الوزن المستهدف</Text>
            </View>
          </View>
          <ActionButton
            title="تعديل بياناتي وحساب الأهداف"
            onPress={() => router.push({ pathname: '/profile-setup', params: { returnTo: 'profile' } })}
            secondary
            icon={<Feather name="edit-2" size={15} color={colors.secondaryForeground} />}
            testID="edit-health-profile"
          />
        </Card>
      ) : null}

      <View onLayout={recordY('weight')}>
      <Card style={styles.weightCard}>
        <View style={styles.cardHeader}>
          <View style={[styles.headerIcon, { backgroundColor: colors.accent }]}>
            <Feather name="trending-up" size={18} color={colors.accentForeground} />
          </View>
          <View style={styles.headerCopy}>
            <Text style={[styles.cardTitle, { color: colors.foreground }]}>متابعة الوزن</Text>
            <Text style={[styles.cardSubtitle, { color: colors.mutedForeground }]}>سجّل وزنك مرة كل يوم</Text>
          </View>
        </View>
        <View style={styles.weightReading}>
          <Text style={[styles.weightValue, { color: colors.foreground }]}>
            {latestWeight ? latestWeight.kilograms.toFixed(1) : '—'}
            <Text style={[styles.weightUnit, { color: colors.mutedForeground }]}> كغ</Text>
          </Text>
          {weightDelta !== null ? (
            <View style={[styles.deltaPill, { backgroundColor: colors.secondary }]}>
              <Feather name={weightDelta > 0 ? 'arrow-up-left' : weightDelta < 0 ? 'arrow-down-left' : 'minus'} size={13} color={colors.secondaryForeground} />
              <Text style={[styles.deltaText, { color: colors.secondaryForeground }]}>
                {Math.abs(weightDelta).toFixed(1)} كغ من آخر تسجيل
              </Text>
            </View>
          ) : (
            <Text style={[styles.cardSubtitle, { color: colors.mutedForeground }]}>تسجيلة جديدة تظهر اتجاه التغيّر</Text>
          )}
        </View>
        <View style={styles.chartWrap}>
          <WeightTrend entries={sortedWeights} width={chartWidth} color={colors.primary} muted={colors.border} />
        </View>
        <View style={styles.addWeightRow}>
          <View style={styles.weightInput}>
            <Field
              label="وزنك اليوم (كغ)"
              value={weightInput}
              onChangeText={setWeightInput}
              keyboardType="decimal-pad"
              placeholder="مثال: 72.5"
              testID="weight-input"
            />
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={saveWeight}
            testID="save-weight"
            style={({ pressed }) => [styles.squareAction, { backgroundColor: colors.primary, opacity: pressed ? 0.78 : 1 }]}
          >
            <Feather name="plus" size={21} color={colors.primaryForeground} />
          </Pressable>
        </View>
        {inputError?.section === 'weight' ? <Text accessibilityLiveRegion="polite" style={[styles.inlineError, { color: colors.destructive }]} testID="weight-input-error">{inputError.message}</Text> : null}
        {sortedWeights.length > 0 ? (
          <View style={styles.recentDates}>
            {sortedWeights.slice(-4).reverse().map((entry) => (
              <View key={entry.id} style={[styles.weightChip, { backgroundColor: colors.secondary }]}>
                <Text style={[styles.weightChipValue, { color: colors.secondaryForeground }]}>{entry.kilograms.toFixed(1)} كغ</Text>
                <Text style={[styles.weightChipDate, { color: colors.mutedForeground }]}>{dateLabel(entry.date)}</Text>
              </View>
            ))}
          </View>
        ) : null}
      </Card>
      </View>

      <View onLayout={recordY('water')}>
      <Card style={styles.waterCard}>
        <View style={styles.cardHeader}>
          <View style={[styles.headerIcon, { backgroundColor: colors.secondary }]}>
            <Feather name="droplet" size={18} color={colors.primary} />
          </View>
          <View style={styles.headerCopy}>
            <Text style={[styles.cardTitle, { color: colors.foreground }]}>شرب الماء</Text>
            <Text style={[styles.cardSubtitle, { color: colors.mutedForeground }]}>تتبّع بسيط طوال اليوم</Text>
          </View>
        </View>
        <View style={styles.waterAmountRow}>
          <Text style={[styles.waterAmount, { color: colors.foreground }]}>{currentWater.toLocaleString('ar-SA')} <Text style={styles.waterUnit}>مل</Text></Text>
          <Text style={[styles.waterGoalLabel, { color: colors.mutedForeground }]}>من {waterGoal.toLocaleString('ar-SA')} مل</Text>
        </View>
        <View style={[styles.waterTrack, { backgroundColor: colors.muted }]}>
          <View style={[styles.waterProgress, { width: `${waterProgress * 100}%`, backgroundColor: colors.primary }]} />
        </View>
        <View style={styles.waterButtons}>
          <Pressable onPress={() => quickWater(-250)} disabled={currentWater === 0} style={[styles.waterButton, { backgroundColor: colors.muted, opacity: currentWater === 0 ? 0.45 : 1 }]} testID="water-minus">
            <Feather name="minus" size={16} color={colors.foreground} />
            <Text style={[styles.waterButtonText, { color: colors.foreground }]}>250 مل</Text>
          </Pressable>
          <Pressable onPress={() => quickWater(500)} style={[styles.waterButton, { backgroundColor: colors.secondary }]} testID="water-plus-500">
            <Feather name="plus" size={16} color={colors.secondaryForeground} />
            <Text style={[styles.waterButtonText, { color: colors.secondaryForeground }]}>500 مل</Text>
          </Pressable>
          <Pressable onPress={() => quickWater(250)} style={[styles.waterButton, { backgroundColor: colors.accent }]} testID="water-plus-250">
            <Feather name="plus" size={16} color={colors.accentForeground} />
            <Text style={[styles.waterButtonText, { color: colors.accentForeground }]}>250 مل</Text>
          </Pressable>
        </View>
        <View style={styles.waterGoalRow}>
          <View style={styles.waterGoalInput}>
            <Field label="الهدف اليومي (مل)" value={waterGoalInput} onChangeText={setWaterGoalInput} keyboardType="number-pad" testID="water-goal-input" />
          </View>
          <Pressable onPress={saveWaterTarget} style={[styles.smallSave, { borderColor: colors.border }]} testID="save-water-goal">
            <Text style={[styles.smallSaveText, { color: colors.primary }]}>حفظ الهدف</Text>
          </Pressable>
        </View>
        {inputError?.section === 'water' ? <Text accessibilityLiveRegion="polite" style={[styles.inlineError, { color: colors.destructive }]} testID="water-input-error">{inputError.message}</Text> : null}
      </Card>
      </View>

      <Card style={styles.notificationsCard}>
        <View style={styles.cardHeader}>
          <View style={[styles.headerIcon, { backgroundColor: colors.accent }]}>
            <Feather name="bell" size={18} color={colors.accentForeground} />
          </View>
          <View style={styles.headerCopy}>
            <Text style={[styles.cardTitle, { color: colors.foreground }]}>رسائل التطبيق</Text>
            <Text style={[styles.cardSubtitle, { color: colors.mutedForeground }]}>
              اختيارية لهذا الجهاز فقط
            </Text>
          </View>
        </View>
        <Text style={[styles.emptyHint, { color: colors.mutedForeground }]}>
          فعّلها إذا رغبت برسائل تذكير الماء والتحفيز. يمكنك إيقافها في أي وقت.
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: !pushLoaded || pushBusy }}
          disabled={!pushLoaded || pushBusy}
          onPress={() => void (pushToken ? disablePushNotifications() : enablePushNotifications())}
          style={[
            styles.pushButton,
            { backgroundColor: pushToken ? colors.secondary : colors.accent },
            (!pushLoaded || pushBusy) && styles.pushButtonDisabled,
          ]}
          testID="toggle-push-notifications"
        >
          <Feather
            name={pushToken ? 'bell-off' : 'bell'}
            size={16}
            color={pushToken ? colors.secondaryForeground : colors.accentForeground}
          />
          <Text style={[styles.pushButtonText, { color: pushToken ? colors.secondaryForeground : colors.accentForeground }]}>
            {!pushLoaded ? 'جارٍ التحقق' : pushBusy ? 'جارٍ التحديث' : pushToken ? 'إيقاف الرسائل على هذا الجهاز' : 'تفعيل الرسائل على هذا الجهاز'}
          </Text>
        </Pressable>
      </Card>

      <Card style={styles.bodyCard}>
        <View style={styles.cardHeader}>
          <View style={[styles.headerIcon, { backgroundColor: colors.accent }]}>
            <Feather name="maximize" size={18} color={colors.accentForeground} />
          </View>
          <View style={styles.headerCopy}>
            <Text style={[styles.cardTitle, { color: colors.foreground }]}>قياسات الجسم</Text>
            <Text style={[styles.cardSubtitle, { color: colors.mutedForeground }]}>تابع تغيّرات المقاسات بالسنتيمتر</Text>
          </View>
        </View>
        <MeasurementGuide />
        {bodySummary.length > 0 ? (
          <View style={styles.measurementSummary}>
            {bodySummary.map((item) => (
              <View key={item.label} style={[styles.measurementPill, { backgroundColor: colors.secondary }]}>
                <Text style={[styles.measurementValue, { color: colors.secondaryForeground }]}>{item.value} سم</Text>
                <Text style={[styles.measurementLabel, { color: colors.mutedForeground }]}>{item.label}</Text>
              </View>
            ))}
            <Text style={[styles.lastMeasured, { color: colors.mutedForeground }]}>آخر تحديث: {dateLabel(latestBody!.date, { day: 'numeric', month: 'long', year: 'numeric' })}</Text>
          </View>
        ) : (
          <Text style={[styles.emptyHint, { color: colors.mutedForeground }]}>ابدأ بقياس واحد أو أكثر؛ احفظها دوريًا لملاحظة التغيّر.</Text>
        )}
        {bodyLogs.length > 1 ? (
          <View style={styles.bodyHistory}>
            <Text style={[styles.historyTitle, { color: colors.foreground }]}>آخر القياسات</Text>
            {bodyLogs.slice(0, 4).map((entry) => (
              <View key={entry.id} style={[styles.bodyHistoryRow, { borderTopColor: colors.border }]}>
                <Text style={[styles.bodyHistoryValues, { color: colors.mutedForeground }]}>{measurementSummary(entry.measurements)}</Text>
                <Text style={[styles.bodyHistoryDate, { color: colors.foreground }]}>{dateLabel(entry.date)}</Text>
              </View>
            ))}
          </View>
        ) : null}
        <View style={styles.measureGrid}>
          {bodyFields.map((field) => (
            <View key={field.label} style={styles.measureField}>
              <Field label={field.label} value={field.value} onChangeText={field.change} keyboardType="decimal-pad" placeholder="—" testID={`measure-${field.label}`} />
            </View>
          ))}
        </View>
        <ActionButton
          title="احفظ القياسات"
          onPress={saveMeasurements}
          secondary
          icon={<Feather name="check" size={17} color={colors.secondaryForeground} />}
          testID="save-measurements"
        />
      </Card>

      <View onLayout={recordY('goals')}>
      <Card style={styles.goalsCard}>
        <SectionTitle>أهداف التغذية</SectionTitle>
        <Text style={[styles.cardSubtitle, { color: colors.mutedForeground, textAlign: 'right' }]}>
          الأهداف الافتراضية إرشادية؛ عدّلها بما يناسبك أو حسب توجيه مختص.
        </Text>
        <MacroBar label="بروتين" value={todayMacros.protein} goal={goals.protein} tint={colors.protein} />
        <MacroBar label="كربوهيدرات" value={todayMacros.carbs} goal={goals.carbs} tint={colors.carbs} />
        <MacroBar label="دهون" value={todayMacros.fat} goal={goals.fat} tint={colors.fat} />
        <View style={styles.goalFields}>
          <Field label="السعرات" value={calories} onChangeText={setCalories} keyboardType="number-pad" testID="goal-calories" />
          <Field label="البروتين (غ)" value={proteinGoal} onChangeText={setProteinGoal} keyboardType="number-pad" testID="goal-protein" />
          <Field label="الكربوهيدرات (غ)" value={carbsGoal} onChangeText={setCarbsGoal} keyboardType="number-pad" testID="goal-carbs" />
          <Field label="الدهون (غ)" value={fatGoal} onChangeText={setFatGoal} keyboardType="number-pad" testID="goal-fat" />
        </View>
        <ActionButton title="حفظ الأهداف" onPress={saveNutritionGoals} icon={<Feather name="check" size={17} color={colors.primaryForeground} />} testID="save-goals" />
        {inputError?.section === 'goals' ? <Text accessibilityLiveRegion="polite" style={[styles.inlineError, { color: colors.destructive }]} testID="goals-input-error">{inputError.message}</Text> : null}
        {savedNotice ? <Text style={[styles.notice, { color: colors.accentForeground }]}>{savedNotice}</Text> : null}
      </Card>
      </View>

      <Card style={styles.photoProgressCard}>
        <View style={styles.cardHeader}>
          <View style={[styles.headerIcon, { backgroundColor: colors.secondary }]}>
            <Feather name="camera" size={18} color={colors.primary} />
          </View>
          <View style={styles.headerCopy}>
            <Text style={[styles.cardTitle, { color: colors.foreground }]}>صور ومقارنة التقدم</Text>
            <Text style={[styles.cardSubtitle, { color: colors.mutedForeground }]}>أضف صورة أسبوعية مع قياساتك</Text>
          </View>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/body-progress')}
          style={[styles.openProgressButton, { borderColor: colors.border }]}
          testID="open-body-progress"
        >
          <Feather name="arrow-left" size={16} color={colors.primary} />
          <Text style={[styles.smallSaveText, { color: colors.primary }]}>فتح سجل الصور والمقارنة</Text>
        </Pressable>
      </Card>

      <Text style={[styles.privacyNote, { color: colors.mutedForeground }]}>
        سجلاتك محفوظة على جهازك. لا تُرسل صور التقدم إلى الذكاء الاصطناعي إلا بعد موافقتك على المقارنة.
      </Text>
    </Page>
  );
}

const styles = StyleSheet.create({
  accountCard: { gap: 13 },
  accountEmail: { fontSize: 14, fontWeight: '800', textAlign: 'right' },
  syncStatusRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 7 },
  accountPrivacy: { fontSize: 11, lineHeight: 18, textAlign: 'right', writingDirection: 'rtl' },
  accountActions: { flexDirection: 'row-reverse', gap: 8 },
  accountAction: {
    flex: 1,
    minHeight: 43,
    borderWidth: 1,
    borderRadius: 13,
    borderColor: 'transparent',
    paddingHorizontal: 8,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  accountActionText: { fontSize: 11, fontWeight: '800', textAlign: 'center' },
  profileCard: { gap: 13 },
  profileStats: { flexDirection: 'row-reverse', gap: 7 },
  profileStat: { flex: 1, minHeight: 65, borderRadius: 13, padding: 8, justifyContent: 'center', alignItems: 'flex-end', gap: 3 },
  profileStatValue: { fontSize: 12, fontWeight: '800', textAlign: 'right' },
  profileStatLabel: { fontSize: 9, textAlign: 'right' },
  weightCard: { gap: 14 },
  waterCard: { gap: 14 },
  notificationsCard: { gap: 13 },
  bodyCard: { gap: 14 },
  photoProgressCard: { gap: 13 },
  goalsCard: { gap: 14 },
  summaryCard: { gap: 12 },
  inlineError: { fontSize: 12.5, fontWeight: '700', textAlign: 'right' },
  summaryHead: { alignItems: 'flex-end', gap: 3 },
  summaryGrid: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 },
  summaryTile: { flexBasis: '31%', flexGrow: 1, minWidth: 96, borderRadius: 16, padding: 10, gap: 4, alignItems: 'flex-end' },
  summaryTileTop: { flexDirection: 'row-reverse', alignItems: 'center', gap: 4 },
  summaryLabel: { fontSize: 10.5, fontWeight: '700', textAlign: 'right' },
  summaryValue: { fontSize: 15, fontWeight: '800', textAlign: 'right' },
  summaryEdit: { flexDirection: 'row-reverse', alignItems: 'center', gap: 3 },
  summaryEditText: { fontSize: 10.5, fontWeight: '800' },
  cardHeader: { flexDirection: 'row-reverse', alignItems: 'center', gap: 11 },
  headerIcon: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  headerCopy: { alignItems: 'flex-end', gap: 3, flex: 1 },
  cardTitle: { fontSize: 16, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  cardSubtitle: { fontSize: 11, textAlign: 'right', writingDirection: 'rtl' },
  weightReading: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', minHeight: 45 },
  weightValue: { fontSize: 30, fontWeight: '800', writingDirection: 'rtl' },
  weightUnit: { fontSize: 14, fontWeight: '600' },
  deltaPill: { flexDirection: 'row-reverse', alignItems: 'center', gap: 5, paddingVertical: 7, paddingHorizontal: 10, borderRadius: 30 },
  deltaText: { fontSize: 10, fontWeight: '700' },
  chartWrap: { alignItems: 'center', overflow: 'hidden' },
  chartEmpty: { justifyContent: 'center', alignItems: 'center', gap: 10, paddingHorizontal: 18 },
  chartEmptyText: { textAlign: 'center', fontSize: 12, writingDirection: 'rtl' },
  addWeightRow: { flexDirection: 'row-reverse', alignItems: 'flex-end', gap: 9 },
  weightInput: { flex: 1 },
  squareAction: { width: 50, height: 50, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  recentDates: { flexDirection: 'row-reverse', gap: 7, flexWrap: 'wrap' },
  weightChip: { borderRadius: 13, paddingVertical: 7, paddingHorizontal: 9, alignItems: 'flex-end', gap: 2 },
  weightChipValue: { fontWeight: '700', fontSize: 11 },
  weightChipDate: { fontSize: 9 },
  waterAmountRow: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'baseline' },
  waterAmount: { fontSize: 26, fontWeight: '800', writingDirection: 'rtl' },
  waterUnit: { fontSize: 13, fontWeight: '600' },
  waterGoalLabel: { fontSize: 12 },
  waterTrack: { height: 10, borderRadius: 10, overflow: 'hidden', alignItems: 'flex-end', flexDirection: 'row-reverse' },
  waterProgress: { height: 10, borderRadius: 10 },
  waterButtons: { flexDirection: 'row-reverse', gap: 7 },
  waterButton: { flex: 1, minHeight: 42, borderRadius: 14, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 5 },
  waterButtonText: { fontSize: 11, fontWeight: '700' },
  waterGoalRow: { flexDirection: 'row-reverse', alignItems: 'flex-end', gap: 9 },
  waterGoalInput: { flex: 1 },
  smallSave: { height: 49, paddingHorizontal: 13, borderWidth: 1, borderRadius: 14, justifyContent: 'center' },
  smallSaveText: { fontSize: 11, fontWeight: '700' },
  pushButton: { minHeight: 44, borderRadius: 14, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 12 },
  pushButtonDisabled: { opacity: 0.55 },
  pushButtonText: { fontSize: 12, fontWeight: '800' },
  openProgressButton: { minHeight: 43, paddingHorizontal: 12, borderWidth: 1, borderRadius: 14, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 8 },
  measurementSummary: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 7 },
  measurementPill: { borderRadius: 13, paddingHorizontal: 10, paddingVertical: 7, alignItems: 'flex-end', gap: 2 },
  measurementValue: { fontSize: 12, fontWeight: '800' },
  measurementLabel: { fontSize: 9 },
  lastMeasured: { width: '100%', textAlign: 'right', fontSize: 10 },
  emptyHint: { textAlign: 'right', writingDirection: 'rtl', fontSize: 12, lineHeight: 20 },
  bodyHistory: { gap: 8 },
  historyTitle: { textAlign: 'right', fontSize: 12, fontWeight: '800' },
  bodyHistoryRow: { borderTopWidth: 1, paddingTop: 8, flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  bodyHistoryValues: { flex: 1, fontSize: 10, textAlign: 'left', writingDirection: 'rtl' },
  bodyHistoryDate: { fontSize: 10, fontWeight: '700' },
  measureGrid: { gap: 11 },
  measureField: { width: '100%' },
  goalFields: { gap: 11 },
  notice: { textAlign: 'center', fontSize: 12, fontWeight: '700' },
  privacyNote: { fontSize: 10, lineHeight: 17, textAlign: 'center', writingDirection: 'rtl', paddingHorizontal: 12 },
});
