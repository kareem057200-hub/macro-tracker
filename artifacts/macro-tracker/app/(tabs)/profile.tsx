'use no memo';
import { Feather } from '@/components/SafeFeather';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  deleteAccount as deleteAccountRequest,
  registerPushDevice,
  useUnregisterPushDevice,
} from '@workspace/api-client-react';
import { useAuth, useClerk, useUser } from '@clerk/expo';
import { useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppText as Text } from '@/components/AppTypography';
import { Linking, Platform, Pressable, StyleSheet, Switch, useColorScheme, useWindowDimensions, View } from 'react-native';
import { Alert } from '@/lib/alert';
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
import {
  bmiCategory,
  calculateBmi,
  calculateMacroCalories,
  calculateNutritionEstimate,
  isPersonalProfile,
  type NutritionEstimate,
} from '@/lib/nutrition-calculations';
import { allergyLabel, type FoodAllergyKey } from '@/lib/allergy-filter';
import { RemoteContentCard } from '@/components/RemoteContentCard';
import { MeasurementGuide } from '@/components/MeasurementGuide';
import { BmiInterpretation } from '@/components/BmiInterpretation';
import { useI18n, tx, useUiLanguage, uiLocale , logicalStyle} from '@/lib/i18n';
import { LanguageToggle, UpdateBanner } from '@/components/AppChrome';
import { useColors } from '@/hooks/useColors';
import { parseDecimalInput } from '@/lib/number-input';
import { enableDevicePush, PUSH_TOKEN_KEY, PUSH_TOKEN_OWNER_KEY } from '@/lib/device-permissions';
import { DevicePermissionCard } from '@/components/DevicePermissionCard';
import themePalettes, { accentSwatches } from '@/constants/colors';
import { useThemePreference, type AccentChoice, type DashboardLayout, type ThemeChoice, type ThemeMode } from '@/context/ThemeContext';
import { StepActivityCard } from '@/components/StepActivity';
import { cancelAllPersonalReminderNotifications } from '@/lib/local-reminders';
import { useRamadanMode } from '@/context/RamadanModeContext';
import { clearDeletedAccountLocalData } from '@/lib/account-local-data';
import { deleteAccountBeforeReminderCleanup } from '@/lib/account-deletion-policy';

const THEME_OPTIONS: { id: ThemeChoice; title: string; note?: string }[] = [
  { id: 'navy', title: 'الكحلي والسماوي' },
  { id: 'botanical', title: 'النباتي والمرجاني', note: 'مظهر ماكروز السابق' },
  { id: 'lilac', title: 'الليلكي الهادئ' },
  { id: 'sunset', title: 'غروب دافئ' },
  { id: 'forest', title: 'غابة هادئة' },
  { id: 'graphite', title: 'الرمادي الأنيق' },
  { id: 'charcoalGold', title: 'فحمي وذهبي', note: 'المظهر الافتراضي · فحمي عميق ولمسات ذهبية' },
  { id: 'citrusPulse', title: 'نبض الحمضيات', note: 'ليموني حيوي مع درجات غابة عميقة' },
  { id: 'obsidian', title: 'أسود سبج', note: 'أسود حقيقي بلمسات فضية هادئة' },
  { id: 'rosewood', title: 'خشب الورد', note: 'وردي توتي عميق ولمسات دافئة' },
  { id: 'emeraldCalm', title: 'أخضر زمردي هادئ', note: 'أخضر طبيعي ودرجات مريحة للعين' },
  { id: 'midnightOcean', title: 'أزرق ليلي', note: 'أزرق بحري هادئ وواضح' },
  { id: 'desertSand', title: 'رملي دافئ', note: 'درجات رملية عربية هادئة' },
];

const FLEXIBLE_DAY_OPTIONS = [
  { day: 6, label: 'السبت' },
  { day: 0, label: 'الأحد' },
  { day: 1, label: 'الاثنين' },
  { day: 2, label: 'الثلاثاء' },
  { day: 3, label: 'الأربعاء' },
  { day: 4, label: 'الخميس' },
  { day: 5, label: 'الجمعة' },
];
const ALLERGY_OPTIONS: FoodAllergyKey[] = ['gluten', 'wheat', 'dairy', 'nuts'];

function translatedThemeTitle(option: (typeof THEME_OPTIONS)[number]) {
  if (option.id === 'obsidian') return tx('أسود سبج');
  if (option.id === 'rosewood') return tx('خشب الورد');
  if (option.id === 'emeraldCalm') return tx('أخضر زمردي هادئ');
  if (option.id === 'midnightOcean') return tx('أزرق ليلي');
  if (option.id === 'desertSand') return tx('رملي دافئ');
  return tx(option.title);
}

function translatedThemeNote(option: (typeof THEME_OPTIONS)[number]) {
  if (option.id === 'obsidian') return tx('أسود حقيقي بلمسات فضية هادئة');
  if (option.id === 'rosewood') return tx('وردي توتي عميق ولمسات دافئة');
  if (option.id === 'emeraldCalm') return tx('أخضر طبيعي ودرجات مريحة للعين');
  if (option.id === 'midnightOcean') return tx('أزرق بحري هادئ وواضح');
  if (option.id === 'desertSand') return tx('درجات رملية عربية هادئة');
  return option.note ? tx(option.note) : '';
}

const THEME_MODE_OPTIONS: { id: ThemeMode; title: string; icon: 'smartphone' | 'sun' | 'moon' }[] = [
  { id: 'system', title: 'حسب الجهاز', icon: 'smartphone' },
  { id: 'light', title: 'فاتح', icon: 'sun' },
  { id: 'dark', title: 'داكن', icon: 'moon' },
];

const ACCENT_OPTIONS: { id: AccentChoice; title: string }[] = [
  { id: 'theme', title: 'لون الثيم' },
  { id: 'cyan', title: 'سماوي' },
  { id: 'violet', title: 'بنفسجي' },
  { id: 'coral', title: 'مرجاني' },
  { id: 'mint', title: 'نعناعي' },
  { id: 'amber', title: 'ذهبي' },
];

const DASHBOARD_LAYOUT_OPTIONS: { id: DashboardLayout; title: string; note: string }[] = [
  { id: 'compact', title: 'الواجهة المختصرة', note: 'السعرات والماكروز دون تكرار' },
  { id: 'classic', title: 'الواجهة التفصيلية', note: 'تحافظ على تفاصيل العرض الحالي' },
];

function dateLabel(date: string, options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) {
  return new Date(`${date}T12:00:00`).toLocaleDateString(uiLocale(), options);
}

function measurementSummary(measurements: BodyMeasurements) {
  return [
    { label: tx('خصر'), value: measurements.waist },
    { label: tx('ورك'), value: measurements.hips },
    { label: tx('صدر'), value: measurements.chest },
    { label: tx('ذراع'), value: measurements.arm },
  ]
    .filter((item) => item.value !== undefined)
    .map((item) => tx('{0} {1} سم', item.label, item.value))
    .join(' · ');
}

function WeightTrend({ entries, width, color, muted }: {
  entries: WeightEntry[];
  width: number;
  color: string;
  muted: string;
}) {
  useUiLanguage();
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
      <View style={logicalStyle([styles.chartEmpty, { height: 125 }])}>
        <Feather name="trending-down" size={22} color={muted} />
        <Text style={logicalStyle([styles.chartEmptyText, { color: muted }])}>{tx('بعد تسجيل وزنك، سيظهر اتجاه التغيّر هنا')}</Text>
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
  useUiLanguage();
  const colors = useColors();
  const { enabled: ramadanMode, ready: ramadanModeReady, setEnabled: setRamadanModeEnabled } = useRamadanMode();
  const { theme, setTheme, colorMode, setColorMode, accent, setAccent, dashboardLayout, setDashboardLayout } = useThemePreference();
  const systemScheme = useColorScheme();
  const previewMode = colorMode === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : colorMode;
  const i18n = useI18n();
  const queryClient = useQueryClient();
  const { width: windowWidth } = useWindowDimensions();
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
    updatePersonalProfile,
    syncStatus,
    syncFailureStage,
    retrySync,
  } = useMacro();
  const { isSignedIn, userId } = useAuth();
  const { user } = useUser();
  const { signOut } = useClerk();
  const [calories, setCalories] = useState(`${goals.calories}`);
  const [proteinGoal, setProteinGoal] = useState(`${goals.protein}`);
  const [carbsGoal, setCarbsGoal] = useState(`${goals.carbs}`);
  const [fatGoal, setFatGoal] = useState(`${goals.fat}`);
  const [weightInput, setWeightInput] = useState('');
  const [pendingWeightGoalUpdate, setPendingWeightGoalUpdate] = useState<{
    kilograms: number;
    estimate: NutritionEstimate | null;
  } | null>(null);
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
  const [pushMessage, setPushMessage] = useState('');
  const [accountDeleteStep, setAccountDeleteStep] = useState<0 | 1 | 2>(0);
  const [accountDeleteBusy, setAccountDeleteBusy] = useState(false);
  const [accountDeleteError, setAccountDeleteError] = useState('');
  const currentWater = waterLogs[todayKey()] ?? 0;
  const flexibleCalories = personalProfile?.flexibleCalories ?? { days: [], extraCalories: 200 as const };
  const allergies = personalProfile?.allergies ?? [];
  const toggleAllergy = (allergy: FoodAllergyKey) => {
    if (!personalProfile) {
      router.push('/profile-setup');
      return;
    }
    const next = allergies.includes(allergy)
      ? allergies.filter((value) => value !== allergy)
      : [...allergies, allergy];
    updatePersonalProfile({ ...personalProfile, allergies: next });
  };
  const saveFlexibleCalories = (next: { days: number[]; extraCalories: 100 | 200 | 300 }) => {
    if (!personalProfile) {
      router.push('/profile-setup');
      return;
    }
    updatePersonalProfile({ ...personalProfile, flexibleCalories: next });
  };
  const toggleFlexibleDay = (day: number) => {
    if (!personalProfile) {
      router.push('/profile-setup');
      return;
    }
    const selected = flexibleCalories.days.includes(day);
    if (!selected && flexibleCalories.days.length >= 3) {
      setSavedNotice(tx('يمكن اختيار 3 أيام مرنة كحد أقصى.'));
      return;
    }
    const days = selected
      ? flexibleCalories.days.filter((value) => value !== day)
      : [...flexibleCalories.days, day].sort((a, b) => a - b);
    saveFlexibleCalories({ ...flexibleCalories, days });
    setSavedNotice(tx('تم حفظ توزيع السعرات المرن.'));
  };
  const scrollRef = useRef<any>(null);
  const sectionY = useRef<Record<'weight' | 'water' | 'goals', number>>({ weight: 0, water: 0, goals: 0 });
  const accountDeleteBusyRef = useRef(false);
  const deleteCurrentAccount = useCallback(async () => {
    if (!userId || accountDeleteBusyRef.current) return;
    accountDeleteBusyRef.current = true;
    setAccountDeleteBusy(true);
    setAccountDeleteError('');
    let deletionSucceeded = false;
    try {
      const { reminderCleanupFailed } = await deleteAccountBeforeReminderCleanup(
        deleteAccountRequest,
        cancelAllPersonalReminderNotifications,
      );
      try {
        await clearDeletedAccountLocalData(userId);
      } catch {
        // Continue signing out after server deletion; local cleanup is best effort.
      }
      queryClient.clear();
      deletionSucceeded = true;
      setAccountDeleteStep(0);
      setAccountDeleteBusy(false);
      await signOut().catch(() => undefined);
      if (reminderCleanupFailed) {
        Alert.alert(
          tx('تم حذف الحساب'),
          tx('تم حذف الحساب، لكن تعذر إلغاء بعض التذكيرات على هذا الجهاز. أوقفها من إعدادات التذكيرات في التطبيق.'),
        );
      }
      router.replace('/sign-in');
    } catch {
      setAccountDeleteError(i18n.t('account.deleteError'));
    } finally {
      accountDeleteBusyRef.current = false;
      if (!deletionSucceeded) setAccountDeleteBusy(false);
    }
  }, [i18n, queryClient, signOut, userId]);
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
  useFocusEffect(useCallback(() => {
    let active = true;
    void (async () => {
      try {
        const token = await AsyncStorage.getItem(PUSH_TOKEN_KEY);
        const ownerId = await AsyncStorage.getItem(PUSH_TOKEN_OWNER_KEY);
        if (!active) return;
        if (token && isSignedIn && user?.id && ownerId !== user.id) {
          setPushBusy(true);
          await registerPushDevice({ token, platform: Platform.OS === 'ios' ? 'ios' : 'android' });
          await AsyncStorage.setItem(PUSH_TOKEN_OWNER_KEY, user.id);
        }
        if (active) {
          setPushToken(token);
          setPushMessage('');
        }
      } catch {
        if (active) {
          setPushToken(null);
          setPushMessage(tx('تعذر ربط الإشعارات بحسابك. أعد تفعيلها بعد التحقق من الاتصال.'));
        }
      } finally {
        if (active) {
          setPushBusy(false);
          setPushLoaded(true);
        }
      }
    })();
    return () => { active = false; };
  }, [isSignedIn, user?.id]));

  const enablePushNotifications = async () => {
    if (!isSignedIn || !user?.id) {
      setPushMessage(tx('سجّل الدخول لتفعيل إشعارات هذا الجهاز.'));
      return;
    }
    setPushBusy(true);
    try {
      const token = await enableDevicePush(user.id);
      setPushToken(token);
      setPushMessage('');
      Alert.alert(tx('تم تفعيل الإشعارات'), tx('سيصلك تنبيه عند إرسال رسالة جديدة لمستخدمي التطبيق.'));
    } catch (error) {
      setPushMessage(error instanceof Error ? error.message : tx('تحقق من اتصال الإنترنت ثم حاول مرة أخرى.'));
      Alert.alert(tx('تعذر تفعيل الإشعارات'), error instanceof Error ? error.message : tx('تحقق من اتصال الإنترنت ثم حاول مرة أخرى.'));
    } finally {
      setPushBusy(false);
    }
  };

  const disablePushNotifications = async () => {
    if (!pushToken) return;
    setPushBusy(true);
    try {
      await unregisterPushDevice.mutateAsync({ data: { token: pushToken } });
      await AsyncStorage.removeItem(PUSH_TOKEN_KEY);
      await AsyncStorage.removeItem(PUSH_TOKEN_OWNER_KEY);
      setPushToken(null);
      setPushMessage('');
    } catch {
      Alert.alert(tx('تعذر إيقاف الإشعارات'), tx('لم يتم إلغاء تسجيل هذا الجهاز. تحقق من الاتصال وحاول مرة أخرى.'));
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
      reportInvalid('weight', tx('تحقق من الوزن'), tx('أدخل وزنًا بالكيلوغرام بين 20 و500.'));
      return;
    }
    setInputError(null);
    const kilograms = Math.round(value * 10) / 10;
    addWeight(kilograms);
    setWeightInput('');
    if (personalProfile) {
      setPendingWeightGoalUpdate({
        kilograms,
        estimate: calculateNutritionEstimate({ ...personalProfile, currentWeightKg: kilograms }),
      });
      setSavedNotice('');
    } else {
      setPendingWeightGoalUpdate(null);
      setSavedNotice(tx('تم تسجيل الوزن؛ جارٍ حفظه. تابع حالة المزامنة أعلى الشاشة.'));
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const keepCurrentGoals = () => {
    setPendingWeightGoalUpdate(null);
    setSavedNotice(tx('تم تسجيل الوزن؛ بقيت أهدافك كما هي.'));
  };

  const applyWeightBasedGoals = () => {
    if (!pendingWeightGoalUpdate) return;
    if (!pendingWeightGoalUpdate.estimate) {
      setPendingWeightGoalUpdate(null);
      jumpTo('goals');
      setSavedNotice(tx('هذا الملف لا يتيح تقديرًا تلقائيًا؛ يمكنك تعديل الأهداف يدويًا.'));
      return;
    }
    updateGoals(pendingWeightGoalUpdate.estimate.goals);
    setPendingWeightGoalUpdate(null);
    setSavedNotice(tx('تم تحديث الأهداف بناءً على وزنك الجديد.'));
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
        Alert.alert(tx('تحقق من القياسات'), tx('أدخل قياسات بالسنتيمتر بين 10 و250.'));
        return;
      }
      next[key] = Math.round(value * 10) / 10;
    }
    if (Object.keys(next).length === 0) {
      Alert.alert(tx('أدخل قياسًا واحدًا على الأقل'), tx('يمكنك تسجيل المتوفر وترك بقية الخانات فارغة.'));
      return;
    }
    addMeasurements(next);
    setSavedNotice(tx('تم تعديل القياسات؛ جارٍ حفظها. تابع حالة الحفظ أعلى الشاشة.'));
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const saveWaterTarget = () => {
    const value = parseDecimalInput(waterGoalInput) ?? Number.NaN;
    if (!Number.isFinite(value) || value < 250 || value > 10000) {
      reportInvalid('water', tx('تحقق من هدف الماء'), tx('أدخل هدفًا بين 250 و10000 ملليلتر.'));
      return;
    }
    setInputError(null);
    setWaterGoal(Math.round(value / 50) * 50);
    setSavedNotice(tx('تم تعديل هدف شرب الماء؛ جارٍ حفظه.'));
  };

  const updateGoalMacro = (key: 'protein' | 'carbs' | 'fat', value: string) => {
    const nextProtein = key === 'protein' ? value : proteinGoal;
    const nextCarbs = key === 'carbs' ? value : carbsGoal;
    const nextFat = key === 'fat' ? value : fatGoal;

    if (key === 'protein') setProteinGoal(value);
    if (key === 'carbs') setCarbsGoal(value);
    if (key === 'fat') setFatGoal(value);

    const parsedProtein = parseDecimalInput(nextProtein);
    const parsedCarbs = parseDecimalInput(nextCarbs);
    const parsedFat = parseDecimalInput(nextFat);
    if (
      parsedProtein !== null && Number.isFinite(parsedProtein) && parsedProtein >= 0
      && parsedCarbs !== null && Number.isFinite(parsedCarbs) && parsedCarbs >= 0
      && parsedFat !== null && Number.isFinite(parsedFat) && parsedFat >= 0
    ) {
      const nextCalories = Math.round(calculateMacroCalories({
        protein: parsedProtein,
        carbs: parsedCarbs,
        fat: parsedFat,
      }));
      if (nextCalories > 0) setCalories(String(nextCalories));
    }
  };

  const saveNutritionGoals = () => {
    const values = [proteinGoal, carbsGoal, fatGoal].map((raw) => parseDecimalInput(raw) ?? Number.NaN);
    const calorieGoal = parseDecimalInput(calories) ?? Number.NaN;
    if (values.some((value) => !Number.isFinite(value) || value <= 0 || value > 10000) ||
      !Number.isFinite(calorieGoal) || calorieGoal <= 0 || calorieGoal > 10000) {
      reportInvalid('goals', tx('تحقق من الأرقام'), tx('أدخل أهدافًا أكبر من صفر وأقل من 10000.'));
      return;
    }
    setInputError(null);
    updateGoals({
      calories: calorieGoal,
      protein: values[0],
      carbs: values[1],
      fat: values[2],
    });
    setSavedNotice(tx('تم تعديل أهداف التغذية؛ جارٍ حفظها.'));
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const quickWater = (amount: number) => {
    addWater(amount);
    Haptics.selectionAsync();
  };

  const waterProgress = Math.min(currentWater / Math.max(waterGoal, 1), 1);
  const macroValues = [proteinGoal, carbsGoal, fatGoal].map((value) => parseDecimalInput(value));
  const macroEnergy = macroValues.every((value) => value !== null && Number.isFinite(value) && value > 0)
    ? calculateMacroCalories({ protein: macroValues[0]!, carbs: macroValues[1]!, fat: macroValues[2]! })
    : 0;
  const macroPercentages = macroEnergy > 0
    ? {
        protein: Math.round((macroValues[0]! * 4 / macroEnergy) * 100),
        carbs: Math.round((macroValues[1]! * 4 / macroEnergy) * 100),
        fat: Math.round((macroValues[2]! * 9 / macroEnergy) * 100),
      }
    : null;
  const bodyFields = [
    { label: tx('محيط الخصر (سم)'), value: waist, change: setWaist },
    { label: tx('محيط الورك (سم)'), value: hips, change: setHips },
    { label: tx('محيط الصدر (سم)'), value: chest, change: setChest },
    { label: tx('محيط الذراع (سم)'), value: arm, change: setArm },
  ];
  const bodySummary = [
    { label: tx('الخصر'), value: latestBody?.measurements.waist },
    { label: tx('الورك'), value: latestBody?.measurements.hips },
    { label: tx('الصدر'), value: latestBody?.measurements.chest },
    { label: tx('الذراع'), value: latestBody?.measurements.arm },
  ].filter((item) => item.value !== undefined);
  const accountEmail = user?.primaryEmailAddress?.emailAddress
    ?? user?.emailAddresses[0]?.emailAddress
    ?? '';
  const syncFailureLabel = syncFailureStage === 'local-save'
    ? tx('حفظ البيانات على الجهاز')
    : syncFailureStage === 'account-read'
      ? tx('قراءة بيانات الحساب')
      : syncFailureStage === 'account-data'
        ? tx('فحص بيانات الحساب')
        : syncFailureStage === 'local-backup'
          ? tx('حفظ نسخة الحماية على الجهاز')
          : syncFailureStage === 'account-write'
            ? tx('إرسال التعديلات إلى الحساب')
            : syncFailureStage === 'account-response'
              ? tx('تأكيد استجابة الحساب')
              : syncFailureStage === 'account-conflict'
                ? tx('حل تعارض التعديلات')
                : tx('الاتصال بالحساب');
  const syncLabel = syncStatus === 'syncing'
    ? tx('جارٍ مزامنة بياناتك')
    : syncStatus === 'synced'
      ? tx('بياناتك محفوظة في حسابك')
      : syncStatus === 'error'
        ? tx('تعذرت المزامنة أثناء {0}؛ لم نحذف بيانات الجهاز', syncFailureLabel)
        : tx('البيانات على هذا الجهاز فقط وغير مزامنة');

  const confirmSignOut = () => {
    const signOutSafely = async () => {
      let remindersFailed = false;
      try {
        await cancelAllPersonalReminderNotifications();
      } catch {
        remindersFailed = true;
      }
      try {
        await signOut();
        queryClient.clear();
      } catch {
        Alert.alert(tx('تعذر تسجيل الخروج'), tx('تحقق من الاتصال وأعد المحاولة.'));
        return;
      }
      if (remindersFailed) {
        Alert.alert(tx('تم تسجيل الخروج'), tx('تعذر إلغاء بعض التذكيرات. أوقفها من إعدادات الإشعارات في جهازك.'));
      }
    };
    Alert.alert(
      tx('تسجيل الخروج'),
      syncStatus === 'synced'
        ? tx('ما تمت مزامنته يبقى في حسابك. صور التقدم محلية على هذا الجهاز ولا تُرفع إلى الحساب.')
        : tx('لديك تعديلات لم تتم مزامنتها؛ تبقى على هذا الجهاز فقط وقد لا تظهر في حسابك. صور التقدم محلية على هذا الجهاز ولا تُرفع إلى الحساب.'),
      [
        { text: tx('إلغاء'), style: 'cancel' },
        { text: tx('تسجيل الخروج'), style: 'destructive', onPress: () => { void signOutSafely(); } },
      ],
    );
  };

  return (
    <Page keyboardAware scrollRef={scrollRef}>
      <View style={logicalStyle({ flexDirection: i18n.row, justifyContent: 'space-between', alignItems: 'center' })}>
        <LanguageToggle testID="profile-language-toggle" />
      </View>
      <Heading title={i18n.t('tabs.profile')} subtitle={tx('وزنك وأهدافك اليومية وعاداتك في مكان واحد')} />
      <Pressable
        accessibilityRole="button"
        testID="profile-open-guide"
        onPress={() => router.push('/guide')}
        style={logicalStyle(({ pressed }) => [{ flexDirection: i18n.row, alignItems: 'center', gap: 12, padding: 16, borderRadius: 20, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, opacity: pressed ? 0.8 : 1 }])}
      >
        <View style={logicalStyle({ width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accent })}>
          <Feather name="book-open" size={18} color={colors.accentForeground} />
        </View>
        <View style={logicalStyle({ flex: 1, gap: 2 })}>
          <Text style={logicalStyle({ color: colors.foreground, fontWeight: '800', fontSize: 15, textAlign: i18n.textAlign })}>{i18n.t('profile.guideTitle')}</Text>
          <Text style={logicalStyle({ color: colors.mutedForeground, fontSize: 12.5, textAlign: i18n.textAlign })}>{i18n.t('profile.guideBody')}</Text>
        </View>
        <Feather name={i18n.forwardIcon} size={18} color={colors.mutedForeground} />
      </Pressable>
      <UpdateBanner />

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={tx('تصدير تقرير التقدم PDF')}
        onPress={() => router.push('/progress-report')}
        testID="open-progress-report"
        style={logicalStyle(({ pressed }) => [
          styles.reportShortcut,
          { backgroundColor: colors.card, borderColor: colors.border, opacity: pressed ? 0.78 : 1 },
        ])}
      >
        <View style={logicalStyle([styles.headerIcon, { backgroundColor: colors.accent }])}>
          <Feather name="file-text" size={18} color={colors.accentForeground} />
        </View>
        <View style={logicalStyle(styles.headerCopy)}>
          <Text style={logicalStyle([styles.cardTitle, { color: colors.foreground }])}>{tx('تقرير التقدم PDF')}</Text>
          <Text style={logicalStyle([styles.cardSubtitle, { color: colors.mutedForeground }])}>{tx('شارك ملخص وجباتك وتمارينك ووزنك دون بيانات حسابك.')}</Text>
        </View>
        <Feather name="chevron-left" size={18} color={colors.mutedForeground} />
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={tx('النسخة الاحتياطية لبياناتي')}
        onPress={() => router.push('/data-backup')}
        testID="open-data-backup"
        style={logicalStyle(({ pressed }) => [
          styles.reportShortcut,
          { backgroundColor: colors.card, borderColor: colors.border, opacity: pressed ? 0.78 : 1 },
        ])}
      >
        <View style={logicalStyle([styles.headerIcon, { backgroundColor: colors.secondary }])}>
          <Feather name="archive" size={18} color={colors.secondaryForeground} />
        </View>
        <View style={logicalStyle(styles.headerCopy)}>
          <Text style={logicalStyle([styles.cardTitle, { color: colors.foreground }])}>{tx('النسخة الاحتياطية لبياناتي')}</Text>
          <Text style={logicalStyle([styles.cardSubtitle, { color: colors.mutedForeground }])}>{tx('احفظ ملفًا أو استعد نسخة سابقة بعد مراجعتها.')}</Text>
        </View>
        <Feather name="chevron-left" size={18} color={colors.mutedForeground} />
      </Pressable>

      <Card style={logicalStyle({ gap: 13 })}>
        <View style={logicalStyle(styles.cardHeader)}>
          <View style={logicalStyle([styles.headerIcon, { backgroundColor: colors.accent }])}>
            <Feather name="droplet" size={18} color={colors.accentForeground} />
          </View>
          <View style={logicalStyle(styles.headerCopy)}>
            <Text style={logicalStyle([styles.cardTitle, { color: colors.foreground }])}>{tx('مظهر التطبيق')}</Text>
            <Text style={logicalStyle([styles.cardSubtitle, { color: colors.mutedForeground }])}>{tx('اختَر ألوان ماكروز على هذا الجهاز فقط')}</Text>
          </View>
        </View>
        <View style={logicalStyle(styles.themeGrid)}>
        {THEME_OPTIONS.map((option) => {
          const selected = theme === option.id;
          const palette = themePalettes.themes[option.id][previewMode];
          return (
            <Pressable
              key={option.id}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={`${translatedThemeTitle(option)}${option.note ? `، ${translatedThemeNote(option)}` : ''}`}
              onPress={() => {
                setTheme(option.id);
                Haptics.selectionAsync().catch(() => {});
              }}
              testID={`theme-choice-${option.id}`}
              style={logicalStyle(({ pressed }) => [
                styles.themeChoice,
                { backgroundColor: selected ? colors.secondary : colors.card, borderColor: selected ? colors.primary : colors.border, opacity: pressed ? 0.78 : 1 },
              ])}
            >
              <View style={logicalStyle(styles.themeChoiceHeader)}>
                <Text numberOfLines={1} style={logicalStyle({ flex: 1, color: colors.foreground, fontSize: 12, fontWeight: '800', textAlign: 'right' })}>{translatedThemeTitle(option)}</Text>
                <View style={logicalStyle([styles.themeRadio, { borderColor: selected ? colors.primary : colors.mutedForeground }])}>
                  {selected ? <View style={logicalStyle([styles.themeRadioSelected, { backgroundColor: colors.primary }])} /> : null}
                </View>
              </View>
              <View style={logicalStyle([styles.themePreview, { backgroundColor: palette.background, borderColor: palette.border }])}>
                {[palette.primary, palette.protein, palette.carbs, palette.fat].map((swatch, index) => (
                  <View key={`${option.id}-swatch-${index}`} style={logicalStyle([styles.themePreviewDot, { backgroundColor: swatch }])} />
                ))}
              </View>
              {option.note ? <Text numberOfLines={1} style={logicalStyle({ color: colors.mutedForeground, fontSize: 10, textAlign: 'right' })}>{tx(option.note)}</Text> : null}
            </Pressable>
          );
        })}
        </View>

        <View style={logicalStyle(styles.themeSectionHeader)}>
          <Text style={logicalStyle({ color: colors.foreground, fontSize: 13, fontWeight: '800', textAlign: 'right' })}>{tx('تخطيط الصفحة الرئيسية')}</Text>
          <Feather name="layout" size={15} color={colors.mutedForeground} />
        </View>
        <View style={logicalStyle({ flexDirection: 'row-reverse', gap: 8 })}>
          {DASHBOARD_LAYOUT_OPTIONS.map((option) => {
            const selected = dashboardLayout === option.id;
            return (
              <Pressable
                key={option.id}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={`${tx(option.title)}، ${tx(option.note)}`}
                onPress={() => {
                  setDashboardLayout(option.id);
                  Haptics.selectionAsync().catch(() => {});
                }}
                testID={`dashboard-layout-${option.id}`}
                style={logicalStyle(({ pressed }) => ({
                  flex: 1,
                  minHeight: 72,
                  justifyContent: 'center',
                  gap: 7,
                  paddingHorizontal: 10,
                  paddingVertical: 9,
                  borderRadius: 15,
                  borderWidth: 1,
                  borderColor: selected ? colors.primary : colors.border,
                  backgroundColor: selected ? colors.secondary : colors.card,
                  opacity: pressed ? 0.78 : 1,
                }))}
              >
                <View style={logicalStyle({ flexDirection: 'row-reverse', alignItems: 'center', gap: 6 })}>
                  <Text numberOfLines={1} style={logicalStyle({ flex: 1, color: colors.foreground, fontSize: 11, fontWeight: '800', textAlign: 'right' })}>{tx(option.title)}</Text>
                  <View style={logicalStyle([styles.themeRadio, { borderColor: selected ? colors.primary : colors.mutedForeground }])}>
                    {selected ? <View style={logicalStyle([styles.themeRadioSelected, { backgroundColor: colors.primary }])} /> : null}
                  </View>
                </View>
                <Text numberOfLines={2} style={logicalStyle({ color: colors.mutedForeground, fontSize: 10, lineHeight: 15, textAlign: 'right' })}>{tx(option.note)}</Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={logicalStyle({ color: colors.mutedForeground, fontSize: 11, lineHeight: 17, textAlign: 'right' })}>
          {tx('اختر تخطيطًا مستقلًا عن ألوان الثيم ووضع الشاشة.')}
        </Text>

        <View style={logicalStyle(styles.themeSectionHeader)}>
          <Text style={logicalStyle({ color: colors.foreground, fontSize: 13, fontWeight: '800', textAlign: 'right' })}>{tx('وضع الشاشة')}</Text>
          <Feather name="sun" size={15} color={colors.mutedForeground} />
        </View>
        <View style={logicalStyle(styles.themeModeRow)}>
          {THEME_MODE_OPTIONS.map((option) => {
            const selected = colorMode === option.id;
            return (
              <Pressable
                key={option.id}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={tx(option.title)}
                onPress={() => {
                  setColorMode(option.id);
                  Haptics.selectionAsync().catch(() => {});
                }}
                testID={`theme-mode-${option.id}`}
                style={logicalStyle([
                  styles.themeModeButton,
                  { backgroundColor: selected ? colors.primary : colors.card, borderColor: selected ? colors.primary : colors.border },
                ])}
              >
                <Feather name={option.icon} size={14} color={selected ? colors.primaryForeground : colors.mutedForeground} />
                <Text style={logicalStyle({ color: selected ? colors.primaryForeground : colors.foreground, fontSize: 11, fontWeight: selected ? '800' : '600' })}>{tx(option.title)}</Text>
              </Pressable>
            );
          })}
        </View>

        <View style={logicalStyle(styles.themeSectionHeader)}>
          <Text style={logicalStyle({ color: colors.foreground, fontSize: 13, fontWeight: '800', textAlign: 'right' })}>{tx('لون التمييز')}</Text>
          <Feather name="sliders" size={15} color={colors.mutedForeground} />
        </View>
        <View style={logicalStyle(styles.themeAccentRow)}>
          {ACCENT_OPTIONS.map((option) => {
            const selected = accent === option.id;
            const swatch = option.id === 'theme'
              ? themePalettes.themes[theme][previewMode]
              : accentSwatches[option.id][previewMode];
            return (
              <Pressable
                key={option.id}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={tx(option.title)}
                onPress={() => {
                  setAccent(option.id);
                  Haptics.selectionAsync().catch(() => {});
                }}
                testID={`theme-accent-${option.id}`}
                style={logicalStyle([
                  styles.themeAccentOption,
                  { backgroundColor: selected ? colors.secondary : 'transparent' },
                ])}
              >
                <View style={logicalStyle([styles.themeAccentSwatch, { backgroundColor: swatch.primary, borderColor: selected ? colors.foreground : colors.border }])}>
                  {selected ? <Feather name="check" size={13} color={swatch.primaryForeground} /> : null}
                </View>
                <Text numberOfLines={1} style={logicalStyle({ color: colors.mutedForeground, fontSize: 9, textAlign: 'center' })}>{tx(option.title)}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={logicalStyle({ color: colors.mutedForeground, fontSize: 11, lineHeight: 17, textAlign: 'right' })}>
          {colorMode === 'system' ? tx('الوضع الحالي يتبع إعدادات الجهاز.') : tx('الوضع المختار يطبق على التطبيق كله.')}
        </Text>
      </Card>

      <RemoteContentCard />

      <Card style={logicalStyle(styles.summaryCard)}>
        <View style={logicalStyle(styles.summaryHead)}>
          <Text style={logicalStyle([styles.cardTitle, { color: colors.foreground }])}>{tx('أهدافك اليومية')}</Text>
          <Text style={logicalStyle([styles.cardSubtitle, { color: colors.mutedForeground }])}>{tx('الأهداف وليست ما استهلكته اليوم')}</Text>
        </View>
        <View style={logicalStyle(styles.summaryGrid)}>
          {([
            { key: 'weight', id: 'weight', label: tx('الوزن الحالي'), value: ready && profileWeight ? tx('{0} كغ', profileWeight.toFixed(1)) : '—', icon: 'trending-up' },
            { key: 'goals', id: 'calories', label: tx('السعرات اليومية'), value: ready ? tx('{0} سعرة', goals.calories) : '—', icon: 'zap' },
            { key: 'goals', id: 'protein', label: tx('البروتين'), value: ready ? tx('{0} غ', goals.protein) : '—', icon: 'target' },
            { key: 'goals', id: 'carbs', label: tx('الكارب'), value: ready ? tx('{0} غ', goals.carbs) : '—', icon: 'target' },
            { key: 'goals', id: 'fat', label: tx('الدهون'), value: ready ? tx('{0} غ', goals.fat) : '—', icon: 'target' },
            { key: 'water', id: 'water', label: tx('هدف الماء'), value: ready ? tx('{0} مل', waterGoal.toLocaleString(uiLocale())) : '—', icon: 'droplet' },
          ] as const).map((item) => (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityLabel={tx('تعديل {0}: {1}', item.label, item.value)}
              onPress={() => jumpTo(item.key)}
              testID={`summary-edit-${item.id}`}
              style={logicalStyle(({ pressed }) => [styles.summaryTile, { backgroundColor: colors.secondary, opacity: pressed ? 0.75 : 1 }])}
            >
              <View style={logicalStyle(styles.summaryTileTop)}>
                <Feather name={item.icon} size={13} color={colors.primary} />
                <Text style={logicalStyle([styles.summaryLabel, { color: colors.mutedForeground }])} numberOfLines={1}>{item.label}</Text>
              </View>
              <Text style={logicalStyle([styles.summaryValue, { color: colors.secondaryForeground }])} numberOfLines={1} testID={`summary-value-${item.id}`}>{item.value}</Text>
              <View style={logicalStyle(styles.summaryEdit)}>
                <Feather name="edit-2" size={11} color={colors.primary} />
                <Text style={logicalStyle([styles.summaryEditText, { color: colors.primary }])}>{tx('تعديل')}</Text>
              </View>
            </Pressable>
          ))}
        </View>
        <Text style={logicalStyle([styles.cardSubtitle, { color: colors.mutedForeground, textAlign: 'right' }])}>
          {tx('تسجيل وزن جديد لا يغيّر أهداف السعرات والماكروز تلقائيًا.')}</Text>
      </Card>

      <Card style={logicalStyle(styles.accountCard)}>
        <View style={logicalStyle(styles.cardHeader)}>
          <View style={logicalStyle([styles.headerIcon, { backgroundColor: colors.secondary }])}>
            <Feather name="cloud" size={18} color={colors.primary} />
          </View>
          <View style={logicalStyle(styles.headerCopy)}>
            <Text style={logicalStyle([styles.cardTitle, { color: colors.foreground }])}>{tx('حسابك ومزامنة بياناتك')}</Text>
            <Text style={logicalStyle([styles.cardSubtitle, { color: colors.mutedForeground }])}>
              {tx('استعد سجلك عند تسجيل الدخول من جوال آخر')}</Text>
          </View>
        </View>

        {isSignedIn ? (
          <>
            <Text style={logicalStyle([styles.accountEmail, { color: colors.foreground }])}>{accountEmail || tx('حسابك متصل')}</Text>
            <View style={logicalStyle(styles.syncStatusRow)}>
              <Feather
                name={syncStatus === 'synced' ? 'check-circle' : syncStatus === 'error' ? 'alert-circle' : syncStatus === 'syncing' ? 'refresh-cw' : 'smartphone'}
                size={16}
                color={syncStatus === 'error' ? colors.destructive : colors.primary}
              />
              <Text style={logicalStyle([styles.cardSubtitle, { color: syncStatus === 'error' ? colors.destructive : colors.mutedForeground }])}>
                {syncLabel}
              </Text>
            </View>
            <Text style={logicalStyle([styles.accountPrivacy, { color: colors.mutedForeground }])}>
              {tx('تتم مزامنة الوجبات والأهداف والوزن والمقاسات والماء والتمارين. صور التقدم تبقى على هذا الجهاز.')}</Text>
            <View style={logicalStyle(styles.accountActions)}>
              <Pressable
                accessibilityRole="button"
                onPress={retrySync}
                style={logicalStyle([styles.accountAction, { backgroundColor: colors.secondary }])}
                testID="retry-account-sync"
              >
                <Feather name="refresh-cw" size={15} color={colors.secondaryForeground} />
                <Text style={logicalStyle([styles.accountActionText, { color: colors.secondaryForeground }])}>{tx('مزامنة الآن')}</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={confirmSignOut}
                style={logicalStyle([styles.accountAction, { borderColor: colors.border }])}
                testID="sign-out"
              >
                <Feather name="log-out" size={15} color={colors.foreground} />
                <Text style={logicalStyle([styles.accountActionText, { color: colors.foreground }])}>{tx('تسجيل الخروج')}</Text>
              </Pressable>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={i18n.t('account.deleteButton')}
              onPress={() => {
                setAccountDeleteError('');
                setAccountDeleteStep(1);
              }}
              style={logicalStyle([styles.accountAction, { flex: 0, alignSelf: 'flex-start', borderColor: colors.destructive }])}
              testID="delete-account"
            >
              <Feather name="trash-2" size={15} color={colors.destructive} />
              <Text style={logicalStyle([styles.accountActionText, { color: colors.destructive }])}>
                {i18n.t('account.deleteButton')}
              </Text>
            </Pressable>
            {accountDeleteStep > 0 ? (
              <View
                style={logicalStyle([
                  styles.accountDeletePanel,
                  { backgroundColor: colors.secondary, borderColor: colors.border },
                ])}
              >
                <Text style={logicalStyle([styles.accountDeleteCopy, { color: colors.foreground }])}>
                  {accountDeleteStep === 1
                    ? i18n.t('account.deleteIntro')
                    : i18n.t('account.deleteFinalBody')}
                </Text>
                {accountDeleteStep === 2 ? (
                  <Text style={logicalStyle([styles.accountDeleteCopy, { color: colors.destructive }])}>
                    {i18n.t('account.deleteFinalTitle')}
                  </Text>
                ) : null}
                {accountDeleteError ? (
                  <Text
                    accessibilityRole="alert"
                    accessibilityLiveRegion="polite"
                    style={logicalStyle([styles.inlineError, { color: colors.destructive }])}
                    testID="delete-account-error"
                  >
                    {accountDeleteError}
                  </Text>
                ) : null}
                <View style={logicalStyle(styles.accountActions)}>
                  <Pressable
                    accessibilityRole="button"
                    disabled={accountDeleteBusy}
                    onPress={() => {
                      if (accountDeleteStep === 1) {
                        setAccountDeleteStep(2);
                      } else {
                        void deleteCurrentAccount();
                      }
                    }}
                    style={logicalStyle([
                      styles.accountAction,
                      { backgroundColor: accountDeleteStep === 2 ? colors.destructive : colors.secondary },
                      accountDeleteBusy && { opacity: 0.6 },
                    ])}
                    testID="confirm-delete-account"
                  >
                    <Text
                      style={logicalStyle([
                        styles.accountActionText,
                        { color: accountDeleteStep === 2 ? colors.primaryForeground : colors.secondaryForeground },
                      ])}
                    >
                      {accountDeleteBusy
                        ? i18n.t('account.deleteLoading')
                        : accountDeleteStep === 1
                          ? i18n.t('account.deleteContinue')
                          : i18n.t('account.deleteConfirm')}
                    </Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    disabled={accountDeleteBusy}
                    onPress={() => {
                      setAccountDeleteStep(0);
                      setAccountDeleteError('');
                    }}
                    style={logicalStyle([styles.accountAction, { borderColor: colors.border }])}
                    testID="cancel-delete-account"
                  >
                    <Text style={logicalStyle([styles.accountActionText, { color: colors.foreground }])}>
                      {i18n.t('common.cancel')}
                    </Text>
                  </Pressable>
                </View>
              </View>
            ) : null}
          </>
        ) : (
          <>
            <Text style={logicalStyle([styles.accountPrivacy, { color: colors.mutedForeground }])}>
              {i18n.t('account.signupInfo')}</Text>
            <View style={logicalStyle(styles.accountActions)}>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push('/sign-up')}
                style={logicalStyle([styles.accountAction, { backgroundColor: colors.primary }])}
                testID="create-account"
              >
                <Feather name="user-plus" size={15} color={colors.primaryForeground} />
                <Text style={logicalStyle([styles.accountActionText, { color: colors.primaryForeground }])}>{tx('إنشاء حساب')}</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push('/sign-in')}
                style={logicalStyle([styles.accountAction, { borderColor: colors.border }])}
                testID="open-sign-in"
              >
                <Feather name="log-in" size={15} color={colors.foreground} />
                <Text style={logicalStyle([styles.accountActionText, { color: colors.foreground }])}>{tx('تسجيل الدخول')}</Text>
              </Pressable>
            </View>
          </>
        )}
      </Card>

      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/subscription')}
        style={logicalStyle([styles.accountCard, { flexDirection: 'row-reverse', alignItems: 'center', padding: 16, borderRadius: 18, backgroundColor: colors.secondary, marginBottom: 14 }])}
        testID="open-subscription"
      >
        <Feather name="award" size={18} color={colors.primary} />
        <Text style={logicalStyle([styles.cardTitle, { flex: 1, color: colors.secondaryForeground }])}>{tx('ماكروز برو والاشتراك')}</Text>
        <Feather name="chevron-left" size={18} color={colors.secondaryForeground} />
      </Pressable>

      {personalProfile && !isPersonalProfile(personalProfile) ? (
        <Card style={logicalStyle(styles.profileCard)}>
          <Text style={logicalStyle([styles.cardTitle, { color: colors.foreground }])}>{tx('راجع بيانات ملفك الصحي')}</Text>
          <Text style={logicalStyle([styles.cardSubtitle, { color: colors.mutedForeground }])}>
            {tx('احتفظنا ببياناتك القديمة، لكن إحدى القيم خارج نطاق الحسابات الصحية المدعوم. صحّحها قبل حساب أهداف غذائية جديدة؛ هذا لا يمنع مزامنة سجلك.')}</Text>
          <ActionButton
            title={tx('تصحيح بيانات الملف الصحي')}
            onPress={() => router.push({ pathname: '/profile-setup', params: { returnTo: 'profile' } })}
            testID="correct-health-profile"
          />
        </Card>
      ) : personalProfile && profileBmi !== null ? (
        <Card style={logicalStyle(styles.profileCard)}>
          <View style={logicalStyle(styles.cardHeader)}>
            <View style={logicalStyle([styles.headerIcon, { backgroundColor: colors.accent }])}>
              <Feather name="user" size={18} color={colors.accentForeground} />
            </View>
            <View style={logicalStyle(styles.headerCopy)}>
              <Text style={logicalStyle([styles.cardTitle, { color: colors.foreground }])}>{tx('ملفك الصحي')}</Text>
              <Text style={logicalStyle([styles.cardSubtitle, { color: colors.mutedForeground }])}>
                {tx('العمر ')}{personalProfile.age} {tx(' سنة · الطول ')}{personalProfile.heightCm} {tx(' سم')}</Text>
            </View>
          </View>
          <View style={logicalStyle(styles.profileStats)}>
            <View style={logicalStyle([styles.profileStat, { backgroundColor: colors.secondary }])}>
              <Text style={logicalStyle([styles.profileStatValue, { color: colors.secondaryForeground }])}>{profileWeight?.toFixed(1)} {tx(' كغ')}</Text>
              <Text style={logicalStyle([styles.profileStatLabel, { color: colors.mutedForeground }])}>{tx('الوزن الحالي')}</Text>
            </View>
            <View style={logicalStyle([styles.profileStat, { backgroundColor: colors.accent }])}>
              <Text style={logicalStyle([styles.profileStatValue, { color: colors.accentForeground }])}>{profileBmi.toFixed(1)}</Text>
              <Text style={logicalStyle([styles.profileStatLabel, { color: colors.mutedForeground }])}>BMI · {bmiCategory(profileBmi, personalProfile.age)}</Text>
            </View>
            <View style={logicalStyle([styles.profileStat, { backgroundColor: colors.muted }])}>
              <Text style={logicalStyle([styles.profileStatValue, { color: colors.foreground }])}>
                {personalProfile.targetWeightKg ? tx('{0} كغ', personalProfile.targetWeightKg) : '—'}
              </Text>
              <Text style={logicalStyle([styles.profileStatLabel, { color: colors.mutedForeground }])}>{tx('الوزن المستهدف')}</Text>
            </View>
          </View>
          <BmiInterpretation bmi={profileBmi} age={personalProfile.age} />
          <ActionButton
            title={tx('تعديل بياناتي وحساب الأهداف')}
            onPress={() => router.push({ pathname: '/profile-setup', params: { returnTo: 'profile' } })}
            secondary
            icon={<Feather name="edit-2" size={15} color={colors.secondaryForeground} />}
            testID="edit-health-profile"
          />
        </Card>
      ) : null}

      <StepActivityCard editableGoal />

      <View onLayout={recordY('weight')}>
      <Card style={logicalStyle(styles.weightCard)}>
        <View style={logicalStyle(styles.cardHeader)}>
          <View style={logicalStyle([styles.headerIcon, { backgroundColor: colors.accent }])}>
            <Feather name="trending-up" size={18} color={colors.accentForeground} />
          </View>
          <View style={logicalStyle(styles.headerCopy)}>
            <Text style={logicalStyle([styles.cardTitle, { color: colors.foreground }])}>{tx('متابعة الوزن')}</Text>
            <Text style={logicalStyle([styles.cardSubtitle, { color: colors.mutedForeground }])}>{tx('سجّل وزنك مرة كل يوم')}</Text>
          </View>
        </View>
        <View style={logicalStyle(styles.weightReading)}>
          <Text style={logicalStyle([styles.weightValue, { color: colors.foreground }])}>
            {latestWeight ? latestWeight.kilograms.toFixed(1) : '—'}
            <Text style={logicalStyle([styles.weightUnit, { color: colors.mutedForeground }])}> {tx(' كغ')}</Text>
          </Text>
          {weightDelta !== null ? (
            <View style={logicalStyle([styles.deltaPill, { backgroundColor: colors.secondary }])}>
              <Feather name={weightDelta > 0 ? 'arrow-up-left' : weightDelta < 0 ? 'arrow-down-left' : 'minus'} size={13} color={colors.secondaryForeground} />
              <Text style={logicalStyle([styles.deltaText, { color: colors.secondaryForeground }])}>
                {Math.abs(weightDelta).toFixed(1)} {tx(' كغ من آخر تسجيل')}</Text>
            </View>
          ) : (
            <Text style={logicalStyle([styles.cardSubtitle, { color: colors.mutedForeground }])}>{tx('تسجيلة جديدة تظهر اتجاه التغيّر')}</Text>
          )}
        </View>
        <View style={logicalStyle(styles.chartWrap)}>
          <WeightTrend entries={sortedWeights} width={chartWidth} color={colors.primary} muted={colors.border} />
        </View>
        <View style={logicalStyle(styles.addWeightRow)}>
          <View style={logicalStyle(styles.weightInput)}>
            <Field
              label={tx('وزنك اليوم (كغ)')}
              value={weightInput}
              onChangeText={setWeightInput}
              keyboardType="decimal-pad"
              placeholder={tx('مثال: 72.5')}
              testID="weight-input"
            />
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={saveWeight}
            testID="save-weight"
            style={logicalStyle(({ pressed }) => [styles.squareAction, { backgroundColor: colors.primary, opacity: pressed ? 0.78 : 1 }])}
          >
            <Feather name="plus" size={21} color={colors.primaryForeground} />
          </Pressable>
        </View>
        {inputError?.section === 'weight' ? <Text accessibilityLiveRegion="polite" style={logicalStyle([styles.inlineError, { color: colors.destructive }])} testID="weight-input-error">{inputError.message}</Text> : null}
        {pendingWeightGoalUpdate ? (
          <View style={logicalStyle([styles.weightGoalPrompt, { backgroundColor: colors.secondary, borderColor: colors.border }])} testID="weight-goal-confirmation">
            <Text style={logicalStyle([styles.cardSubtitle, { color: colors.foreground }])}>
              {tx('سجّلنا وزنك {0} كغ. هل تريد تحديث أهداف السعرات والماكروز؟', pendingWeightGoalUpdate.kilograms.toFixed(1))}
            </Text>
            {pendingWeightGoalUpdate.estimate && pendingWeightGoalUpdate.estimate.goals.calories < 1200 ? (
              <Text accessibilityLiveRegion="polite" style={logicalStyle([styles.cardSubtitle, { color: colors.destructive }])}>
                {tx('التقدير أقل من 1200 سعرة؛ راجعه مع مختص قبل اعتماده.')}
              </Text>
            ) : null}
            {pendingWeightGoalUpdate.estimate ? (
              <ActionButton title={tx('إعادة حساب الأهداف')} onPress={applyWeightBasedGoals} icon={<Feather name="refresh-cw" size={16} color={colors.primaryForeground} />} testID="recalculate-weight-goals" />
            ) : (
              <ActionButton title={tx('تعديل الأهداف يدويًا')} onPress={applyWeightBasedGoals} secondary testID="edit-weight-goals" />
            )}
            <ActionButton title={tx('الإبقاء على الأهداف')} onPress={keepCurrentGoals} secondary testID="keep-current-goals" />
          </View>
        ) : null}
        {sortedWeights.length > 0 ? (
          <View style={logicalStyle(styles.recentDates)}>
            {sortedWeights.slice(-4).reverse().map((entry) => (
              <View key={entry.id} style={logicalStyle([styles.weightChip, { backgroundColor: colors.secondary }])}>
                <Text style={logicalStyle([styles.weightChipValue, { color: colors.secondaryForeground }])}>{entry.kilograms.toFixed(1)} {tx(' كغ')}</Text>
                <Text style={logicalStyle([styles.weightChipDate, { color: colors.mutedForeground }])}>{dateLabel(entry.date)}</Text>
              </View>
            ))}
          </View>
        ) : null}
      </Card>
      </View>

      <View onLayout={recordY('water')}>
      <Card style={logicalStyle(styles.waterCard)}>
        <View style={logicalStyle(styles.cardHeader)}>
          <View style={logicalStyle([styles.headerIcon, { backgroundColor: colors.secondary }])}>
            <Feather name="droplet" size={18} color={colors.primary} />
          </View>
          <View style={logicalStyle(styles.headerCopy)}>
            <Text style={logicalStyle([styles.cardTitle, { color: colors.foreground }])}>{tx('شرب الماء')}</Text>
            <Text style={logicalStyle([styles.cardSubtitle, { color: colors.mutedForeground }])}>{tx('تتبّع بسيط طوال اليوم')}</Text>
          </View>
        </View>
        <View style={logicalStyle(styles.waterAmountRow)}>
          <Text style={logicalStyle([styles.waterAmount, { color: colors.foreground }])}>{currentWater.toLocaleString(uiLocale())} <Text style={logicalStyle(styles.waterUnit)}>{tx('مل')}</Text></Text>
          <Text style={logicalStyle([styles.waterGoalLabel, { color: colors.mutedForeground }])}>{tx('من ')}{waterGoal.toLocaleString(uiLocale())} {tx(' مل')}</Text>
        </View>
        <View style={logicalStyle([styles.waterTrack, { backgroundColor: colors.muted }])}>
          <View style={logicalStyle([styles.waterProgress, { width: `${waterProgress * 100}%`, backgroundColor: colors.primary }])} />
        </View>
        <View style={logicalStyle(styles.waterButtons)}>
          <Pressable onPress={() => quickWater(-250)} disabled={currentWater === 0} style={logicalStyle([styles.waterButton, { backgroundColor: colors.muted, opacity: currentWater === 0 ? 0.45 : 1 }])} testID="water-minus">
            <Feather name="minus" size={16} color={colors.foreground} />
            <Text style={logicalStyle([styles.waterButtonText, { color: colors.foreground }])}>{tx('250 مل')}</Text>
          </Pressable>
          <Pressable onPress={() => quickWater(500)} style={logicalStyle([styles.waterButton, { backgroundColor: colors.secondary }])} testID="water-plus-500">
            <Feather name="plus" size={16} color={colors.secondaryForeground} />
            <Text style={logicalStyle([styles.waterButtonText, { color: colors.secondaryForeground }])}>{tx('500 مل')}</Text>
          </Pressable>
          <Pressable onPress={() => quickWater(250)} style={logicalStyle([styles.waterButton, { backgroundColor: colors.accent }])} testID="water-plus-250">
            <Feather name="plus" size={16} color={colors.accentForeground} />
            <Text style={logicalStyle([styles.waterButtonText, { color: colors.accentForeground }])}>{tx('250 مل')}</Text>
          </Pressable>
        </View>
        <View style={logicalStyle(styles.waterGoalRow)}>
          <View style={logicalStyle(styles.waterGoalInput)}>
            <Field label={tx('الهدف اليومي (مل)')} value={waterGoalInput} onChangeText={setWaterGoalInput} keyboardType="number-pad" testID="water-goal-input" />
          </View>
          <Pressable onPress={saveWaterTarget} style={logicalStyle([styles.smallSave, { borderColor: colors.border }])} testID="save-water-goal">
            <Text style={logicalStyle([styles.smallSaveText, { color: colors.primary }])}>{tx('حفظ الهدف')}</Text>
          </Pressable>
        </View>
        {inputError?.section === 'water' ? <Text accessibilityLiveRegion="polite" style={logicalStyle([styles.inlineError, { color: colors.destructive }])} testID="water-input-error">{inputError.message}</Text> : null}
      </Card>
      </View>

      <DevicePermissionCard alwaysVisible cameraOnly />
      <Card style={logicalStyle(styles.notificationsCard)}>
        <View style={logicalStyle(styles.cardHeader)}>
          <View style={logicalStyle([styles.headerIcon, { backgroundColor: colors.accent }])}>
            <Feather name="bell" size={18} color={colors.accentForeground} />
          </View>
          <View style={logicalStyle(styles.headerCopy)}>
            <Text style={logicalStyle([styles.cardTitle, { color: colors.foreground }])}>{tx('رسائل التطبيق')}</Text>
            <Text style={logicalStyle([styles.cardSubtitle, { color: colors.mutedForeground }])}>
              {tx('اختيارية لهذا الجهاز فقط')}</Text>
          </View>
        </View>
        <Text style={logicalStyle([styles.emptyHint, { color: colors.mutedForeground }])}>
          {tx('فعّلها إذا رغبت برسائل تذكير الماء والتحفيز. يمكنك إيقافها في أي وقت.')}</Text>
        {pushMessage ? <Text accessibilityLiveRegion="polite" style={logicalStyle([styles.inlineError, { color: colors.destructive }])} testID="push-status-message">{pushMessage}</Text> : null}
        {!isSignedIn ? <Text style={logicalStyle([styles.emptyHint, { color: colors.mutedForeground }])}>{tx('سجّل الدخول لإدارة إشعارات هذا الجهاز.')}</Text> : null}
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: !pushLoaded || pushBusy || !isSignedIn }}
          disabled={!pushLoaded || pushBusy || !isSignedIn}
          onPress={() => void (pushToken ? disablePushNotifications() : enablePushNotifications())}
          style={logicalStyle([
            styles.pushButton,
            { backgroundColor: pushToken ? colors.secondary : colors.accent },
            (!pushLoaded || pushBusy || !isSignedIn) && styles.pushButtonDisabled,
          ])}
          testID="toggle-push-notifications"
        >
          <Feather
            name={pushToken ? 'bell-off' : 'bell'}
            size={16}
            color={pushToken ? colors.secondaryForeground : colors.accentForeground}
          />
          <Text style={logicalStyle([styles.pushButtonText, { color: pushToken ? colors.secondaryForeground : colors.accentForeground }])}>
            {!pushLoaded ? tx('جارٍ التحقق') : pushBusy ? tx('جارٍ التحديث') : pushToken ? tx('إيقاف الرسائل على هذا الجهاز') : tx('تفعيل الرسائل على هذا الجهاز')}
          </Text>
        </Pressable>
      </Card>

      <Card style={logicalStyle(styles.notificationsCard)}>
        <View style={logicalStyle(styles.cardHeader)}>
          <View style={logicalStyle([styles.headerIcon, { backgroundColor: colors.secondary }])}>
            <Feather name="clock" size={18} color={colors.secondaryForeground} />
          </View>
          <View style={logicalStyle(styles.headerCopy)}>
            <Text style={logicalStyle([styles.cardTitle, { color: colors.foreground }])}>{tx('تذكيرات الماء والمكملات')}</Text>
            <Text style={logicalStyle([styles.cardSubtitle, { color: colors.mutedForeground }])}>
              {tx('حدد الرسالة والتكرار والوقت من جهازك')}
            </Text>
          </View>
        </View>
        <ActionButton
          title={tx('إدارة التذكيرات')}
          onPress={() => router.push('/reminders')}
          icon={<Feather name="bell" size={16} color={colors.primaryForeground} />}
          testID="open-local-reminders"
        />
      </Card>

      <Card style={logicalStyle(styles.notificationsCard)}>
        <View style={logicalStyle(styles.cardHeader)}>
          <View style={logicalStyle([styles.headerIcon, { backgroundColor: colors.accent }])}>
            <Feather name="moon" size={18} color={colors.accentForeground} />
          </View>
          <View style={logicalStyle(styles.headerCopy)}>
            <Text style={logicalStyle([styles.cardTitle, { color: colors.foreground }])}>{tx('وضع رمضان')}</Text>
            <Text style={logicalStyle([styles.cardSubtitle, { color: colors.mutedForeground }])}>
              {tx('يعرض الإفطار والسناك والسحور بترتيب رمضان، ويضبط التذكيرات الذكية إلى المساء.')}
            </Text>
          </View>
          <Switch
            value={ramadanMode}
            disabled={!ramadanModeReady}
            onValueChange={(enabled) => {
              void setRamadanModeEnabled(enabled).catch(() => {
                Alert.alert(tx('وضع رمضان'), tx('تعذر حفظ إعداد وضع رمضان على هذا الجهاز.'));
              });
            }}
            accessibilityLabel={tx('تفعيل وضع رمضان')}
            testID="ramadan-mode-toggle"
          />
        </View>
      </Card>

      <Card style={logicalStyle(styles.bodyCard)}>
        <View style={logicalStyle(styles.cardHeader)}>
          <View style={logicalStyle([styles.headerIcon, { backgroundColor: colors.accent }])}>
            <Feather name="maximize" size={18} color={colors.accentForeground} />
          </View>
          <View style={logicalStyle(styles.headerCopy)}>
            <Text style={logicalStyle([styles.cardTitle, { color: colors.foreground }])}>{tx('قياسات الجسم')}</Text>
            <Text style={logicalStyle([styles.cardSubtitle, { color: colors.mutedForeground }])}>{tx('تابع تغيّرات المقاسات بالسنتيمتر')}</Text>
          </View>
        </View>
        <MeasurementGuide />
        {bodySummary.length > 0 ? (
          <View style={logicalStyle(styles.measurementSummary)}>
            {bodySummary.map((item) => (
              <View key={item.label} style={logicalStyle([styles.measurementPill, { backgroundColor: colors.secondary }])}>
                <Text style={logicalStyle([styles.measurementValue, { color: colors.secondaryForeground }])}>{item.value} {tx(' سم')}</Text>
                <Text style={logicalStyle([styles.measurementLabel, { color: colors.mutedForeground }])}>{item.label}</Text>
              </View>
            ))}
            <Text style={logicalStyle([styles.lastMeasured, { color: colors.mutedForeground }])}>{tx('آخر تحديث: ')}{dateLabel(latestBody!.date, { day: 'numeric', month: 'long', year: 'numeric' })}</Text>
          </View>
        ) : (
          <Text style={logicalStyle([styles.emptyHint, { color: colors.mutedForeground }])}>{tx('ابدأ بقياس واحد أو أكثر؛ احفظها دوريًا لملاحظة التغيّر.')}</Text>
        )}
        {bodyLogs.length > 1 ? (
          <View style={logicalStyle(styles.bodyHistory)}>
            <Text style={logicalStyle([styles.historyTitle, { color: colors.foreground }])}>{tx('آخر القياسات')}</Text>
            {bodyLogs.slice(0, 4).map((entry) => (
              <View key={entry.id} style={logicalStyle([styles.bodyHistoryRow, { borderTopColor: colors.border }])}>
                <Text style={logicalStyle([styles.bodyHistoryValues, { color: colors.mutedForeground }])}>{measurementSummary(entry.measurements)}</Text>
                <Text style={logicalStyle([styles.bodyHistoryDate, { color: colors.foreground }])}>{dateLabel(entry.date)}</Text>
              </View>
            ))}
          </View>
        ) : null}
        <View style={logicalStyle(styles.measureGrid)}>
          {bodyFields.map((field) => (
            <View key={field.label} style={logicalStyle(styles.measureField)}>
              <Field label={field.label} value={field.value} onChangeText={field.change} keyboardType="decimal-pad" placeholder="—" testID={`measure-${field.label}`} />
            </View>
          ))}
        </View>
        <ActionButton
          title={tx('احفظ القياسات')}
          onPress={saveMeasurements}
          secondary
          icon={<Feather name="check" size={17} color={colors.secondaryForeground} />}
          testID="save-measurements"
        />
      </Card>

      <View onLayout={recordY('goals')}>
      <Card style={logicalStyle(styles.goalsCard)}>
        <SectionTitle>{tx('أهداف التغذية')}</SectionTitle>
        <Text style={logicalStyle([styles.cardSubtitle, { color: colors.mutedForeground, textAlign: 'right' }])}>
          {tx('الأهداف الافتراضية إرشادية؛ عدّلها بما يناسبك أو حسب توجيه مختص.')}</Text>
        <MacroBar label={tx('بروتين')} value={todayMacros.protein} goal={goals.protein} tint={colors.protein} />
        <MacroBar label={tx('كربوهيدرات')} value={todayMacros.carbs} goal={goals.carbs} tint={colors.carbs} />
        <MacroBar label={tx('دهون')} value={todayMacros.fat} goal={goals.fat} tint={colors.fat} />
        <View style={logicalStyle(styles.goalFields)}>
          <Field
            label={tx('السعرات')}
            value={calories}
            onChangeText={setCalories}
            keyboardType="number-pad"
            hint={tx('تُحسب تلقائيًا من الماكروز، ويمكنك تعديلها يدويًا.')}
            testID="goal-calories"
          />
          <Field label={tx('البروتين (غ)')} value={proteinGoal} onChangeText={(value) => updateGoalMacro('protein', value)} keyboardType="number-pad" testID="goal-protein" />
          <Field label={tx('الكربوهيدرات (غ)')} value={carbsGoal} onChangeText={(value) => updateGoalMacro('carbs', value)} keyboardType="number-pad" testID="goal-carbs" />
          <Field label={tx('الدهون (غ)')} value={fatGoal} onChangeText={(value) => updateGoalMacro('fat', value)} keyboardType="number-pad" testID="goal-fat" />
        </View>
        {macroPercentages ? (
          <Text style={logicalStyle([styles.cardSubtitle, { color: colors.mutedForeground, textAlign: 'right' }])}>
            {tx('توزيع طاقة الماكروز: بروتين {0}% · كربوهيدرات {1}% · دهون {2}%.', macroPercentages.protein, macroPercentages.carbs, macroPercentages.fat)}
          </Text>
        ) : null}
        <Text style={logicalStyle([styles.cardSubtitle, { color: colors.mutedForeground, textAlign: 'right' }])}>
          {tx('عند تعديل البروتين أو الكربوهيدرات أو الدهون تُحدَّث السعرات تلقائيًا (4 للبروتين والكارب، و9 للدهون).')}
        </Text>
        <ActionButton title={tx('حفظ الأهداف')} onPress={saveNutritionGoals} icon={<Feather name="check" size={17} color={colors.primaryForeground} />} testID="save-goals" />
        {inputError?.section === 'goals' ? <Text accessibilityLiveRegion="polite" style={logicalStyle([styles.inlineError, { color: colors.destructive }])} testID="goals-input-error">{inputError.message}</Text> : null}
        {savedNotice ? <Text style={logicalStyle([styles.notice, { color: colors.accentForeground }])}>{savedNotice}</Text> : null}
      </Card>
      </View>

      <Card style={logicalStyle(styles.goalsCard)}>
        <SectionTitle>{tx('توزيع مرن للسعرات')}</SectionTitle>
        <Text style={logicalStyle([styles.cardSubtitle, { color: colors.mutedForeground, textAlign: 'right' }])}>
          {tx('اختر حتى 3 أيام بميزانية أعلى. يعيد التطبيق توزيع السعرات على بقية الأسبوع ليبقى مجموع الأسبوع كما هو.')}
        </Text>
        <View style={logicalStyle({ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 7 })}>
          {FLEXIBLE_DAY_OPTIONS.map(({ day, label }) => {
            const selected = flexibleCalories.days.includes(day);
            return (
              <Pressable
                key={day}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => toggleFlexibleDay(day)}
                style={logicalStyle({
                  borderWidth: 1,
                  borderColor: selected ? colors.primary : colors.border,
                  backgroundColor: selected ? colors.primary : colors.card,
                  borderRadius: 12,
                  paddingHorizontal: 11,
                  paddingVertical: 9,
                })}
                testID={`flexible-calorie-day-${day}`}
              >
                <Text style={logicalStyle({ color: selected ? colors.primaryForeground : colors.foreground, fontSize: 12, fontWeight: '700' })}>
                  {tx(label)}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={logicalStyle([styles.cardSubtitle, { color: colors.foreground, textAlign: 'right' }])}>
          {tx('الزيادة في اليوم المرن')}
        </Text>
        <View style={logicalStyle({ flexDirection: 'row-reverse', gap: 8 })}>
          {([100, 200, 300] as const).map((amount) => {
            const selected = flexibleCalories.extraCalories === amount;
            return (
              <Pressable
                key={amount}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => saveFlexibleCalories({ ...flexibleCalories, extraCalories: amount })}
                style={logicalStyle({
                  borderWidth: 1,
                  borderColor: selected ? colors.primary : colors.border,
                  backgroundColor: selected ? colors.secondary : colors.card,
                  borderRadius: 12,
                  paddingHorizontal: 13,
                  paddingVertical: 9,
                })}
                testID={`flexible-calorie-amount-${amount}`}
              >
                <Text style={logicalStyle({ color: selected ? colors.primary : colors.foreground, fontSize: 12, fontWeight: '700' })}>
                  +{amount} {tx('سعرة')}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={logicalStyle([styles.cardSubtitle, { color: colors.mutedForeground, textAlign: 'right' }])}>
          {flexibleCalories.days.length
            ? tx('تم حفظ اختيارك. هذه الميزة تغيّر التوزيع اليومي فقط ولا تغيّر أهداف المغذيات أو مجموع السعرات الأسبوعي.')
            : tx('لا توجد أيام مرنة محددة؛ سيبقى هدفك اليومي متساويًا طوال الأسبوع.')}
        </Text>
      </Card>

      <Card style={logicalStyle(styles.goalsCard)}>
        <SectionTitle>{tx('المغذيات الإضافية')}</SectionTitle>
        <Text style={logicalStyle([styles.cardSubtitle, { color: colors.mutedForeground, textAlign: 'right' }])}>
          {tx('افتح العناصر الأربعة الإضافية تلقائيًا.')}
        </Text>
        <View style={logicalStyle({ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 12 })}>
          <Text style={logicalStyle({ color: colors.foreground, fontSize: 13, fontWeight: '700', textAlign: 'right', flex: 1 })}>
            {tx('فتح العناصر الإضافية افتراضيًا')}
          </Text>
          <Switch
            accessibilityLabel={tx('فتح العناصر الإضافية افتراضيًا')}
            value={personalProfile?.showVitaminsAndMinerals === true}
            onValueChange={(enabled) => {
              if (!personalProfile) {
                router.push('/profile-setup');
                return;
              }
              updatePersonalProfile({ ...personalProfile, showVitaminsAndMinerals: enabled });
            }}
            trackColor={{ false: colors.muted, true: colors.primary }}
            thumbColor={colors.card}
            testID="toggle-vitamins-and-minerals"
          />
        </View>
        <Pressable
          accessibilityRole="link"
          onPress={() => void Linking.openURL('https://www.fda.gov/media/135621/download').catch(() => {})}
          style={logicalStyle({ alignSelf: 'flex-end', paddingVertical: 5 })}
          testID="vitamin-daily-values-source"
        >
          <Text style={logicalStyle({ color: colors.primary, fontSize: 12, fontWeight: '700', textAlign: 'right' })}>
            {tx('مصدر القيم المرجعية: FDA')}
          </Text>
        </Pressable>
      </Card>

      <Card style={logicalStyle(styles.goalsCard)}>
        <SectionTitle>{tx('استبعاد مسببات الحساسية')}</SectionTitle>
        <Text style={logicalStyle([styles.cardSubtitle, { color: colors.mutedForeground, textAlign: 'right' }])}>
          {tx('تُستبعد الاقتراحات التي يظهر اسم مكوّنها بوضوح ضمن اختيارك. هذا الفلتر لا يضمن السلامة ولا يكشف التلوث العرضي؛ راجع الملصق دائمًا.')}
        </Text>
        <View style={logicalStyle({ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 7 })}>
          {ALLERGY_OPTIONS.map((allergy) => {
            const selected = allergies.includes(allergy);
            return (
              <Pressable
                key={allergy}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => toggleAllergy(allergy)}
                style={logicalStyle({
                  borderWidth: 1,
                  borderColor: selected ? colors.primary : colors.border,
                  backgroundColor: selected ? colors.secondary : colors.card,
                  borderRadius: 12,
                  paddingHorizontal: 11,
                  paddingVertical: 9,
                })}
                testID={`allergy-filter-${allergy}`}
              >
                <Text style={logicalStyle({ color: selected ? colors.primary : colors.foreground, fontSize: 12, fontWeight: '700' })}>
                  {tx(allergyLabel(allergy))}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </Card>

      <Card style={logicalStyle(styles.goalsCard)}>
        <SectionTitle>{tx('مؤقّت الصيام المتقطع')}</SectionTitle>
        <Text style={logicalStyle([styles.cardSubtitle, { color: colors.mutedForeground, textAlign: 'right' }])}>
          {tx('ابدأ مؤقّتًا اختياريًا من 12/12 أو 14/10 أو 16/8، مع إمكانية تخصيص الساعات.')}
        </Text>
        <ActionButton
          title={tx('فتح مؤقّت الصيام')}
          secondary
          onPress={() => router.push('/fasting')}
          icon={<Feather name="clock" size={17} color={colors.secondaryForeground} />}
          testID="open-fasting-timer"
        />
      </Card>

      <Card style={logicalStyle(styles.photoProgressCard)}>
        <View style={logicalStyle(styles.cardHeader)}>
          <View style={logicalStyle([styles.headerIcon, { backgroundColor: colors.secondary }])}>
            <Feather name="camera" size={18} color={colors.primary} />
          </View>
          <View style={logicalStyle(styles.headerCopy)}>
            <Text style={logicalStyle([styles.cardTitle, { color: colors.foreground }])}>{tx('صور ومقارنة التقدم')}</Text>
            <Text style={logicalStyle([styles.cardSubtitle, { color: colors.mutedForeground }])}>{tx('أضف صورة أسبوعية مع قياساتك')}</Text>
          </View>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/body-progress')}
          style={logicalStyle([styles.openProgressButton, { borderColor: colors.border }])}
          testID="open-body-progress"
        >
          <Feather name="arrow-left" size={16} color={colors.primary} />
          <Text style={logicalStyle([styles.smallSaveText, { color: colors.primary }])}>{tx('فتح سجل الصور والمقارنة')}</Text>
        </Pressable>
      </Card>

      <Card style={logicalStyle(styles.goalsCard)}>
        <View style={logicalStyle({ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 12 })}>
          <View style={logicalStyle({ flex: 1, gap: 4, alignItems: 'flex-end' })}>
            <Text style={logicalStyle([styles.cardTitle, { color: colors.foreground }])}>{tx('سياسة الخصوصية')}</Text>
            <Text style={logicalStyle([styles.cardSubtitle, { color: colors.mutedForeground }])}>{tx('تفاصيل البيانات والتحليل الذكي')}</Text>
          </View>
          <Feather name="shield" size={20} color={colors.primary} />
        </View>
        <ActionButton
          title={tx('عرض سياسة الخصوصية')}
          secondary
          onPress={() => router.push('/privacy-policy')}
          icon={<Feather name="arrow-left" size={16} color={colors.secondaryForeground} />}
          testID="open-privacy-policy"
        />
      </Card>
    </Page>
  );
}

const styles = StyleSheet.create({
  accountCard: { gap: 13 },
  accountEmail: { fontSize: 14, fontWeight: '800', textAlign: 'right' },
  syncStatusRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 7 },
  accountPrivacy: { fontSize: 11, lineHeight: 18, textAlign: 'right', writingDirection: 'rtl' },
  accountActions: { flexDirection: 'row-reverse', gap: 8 },
  accountDeletePanel: { gap: 10, padding: 12, borderWidth: 1, borderRadius: 14 },
  accountDeleteCopy: { fontSize: 12, lineHeight: 19, textAlign: 'right', writingDirection: 'rtl' },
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
  weightGoalPrompt: { gap: 10, padding: 12, borderWidth: 1, borderRadius: 14 },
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
  reportShortcut: { flexDirection: 'row-reverse', alignItems: 'center', gap: 11, borderWidth: 1, borderRadius: 18, padding: 13 },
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
  themeGrid: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 },
  themeChoice: { width: '48%', minHeight: 78, borderWidth: 1, borderRadius: 16, padding: 9, gap: 8 },
  themeChoiceHeader: { flexDirection: 'row-reverse', alignItems: 'center', gap: 6 },
  themePreview: { minHeight: 25, borderWidth: 1, borderRadius: 9, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-around', paddingHorizontal: 7 },
  themePreviewDot: { width: 12, height: 12, borderRadius: 6 },
  themeRadio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  themeRadioSelected: { width: 12, height: 12, borderRadius: 6 },
  themeSectionHeader: { flexDirection: 'row-reverse', alignItems: 'center', gap: 7, marginTop: 2 },
  themeModeRow: { flexDirection: 'row-reverse', gap: 6 },
  themeModeButton: { flex: 1, minHeight: 41, borderRadius: 12, borderWidth: 1, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: 4 },
  themeAccentRow: { flexDirection: 'row-reverse', justifyContent: 'space-between', gap: 3 },
  themeAccentOption: { minWidth: 42, alignItems: 'center', gap: 4, paddingVertical: 5, paddingHorizontal: 3, borderRadius: 10 },
  themeAccentSwatch: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});
