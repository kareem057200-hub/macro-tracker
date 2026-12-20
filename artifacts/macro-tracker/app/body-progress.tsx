'use no memo';
import { tx, useUiLanguage, uiLocale , logicalStyle} from '@/lib/i18n';
import { useUnsavedWork } from '@/lib/app-updates';
import { Feather } from '@/components/SafeFeather';
import { useAuth } from '@clerk/expo';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  useAnalyzeBodyProgress,
  type BodyProgressAnalysis,
} from '@workspace/api-client-react';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { ActionButton, Card, Heading, Page, SectionTitle } from '@/components/MacroUI';
import { todayKey, useMacro, type BodyMeasurements } from '@/context/MacroContext';
import { useColors } from '@/hooks/useColors';
import { usePrivateOwner } from '@/hooks/usePrivateOwner';
import { orphanedProgressPhotoUris } from '@/lib/progress-photo-retention';
import { compressImageForUpload } from '@/lib/image-compress';
import { estimateWeightGoalEta } from '@/lib/weight-goal-eta';
import { findStableWeightMeasurementProgress } from '@/lib/body-measurement-trend';

type ProgressPhoto = {
  id: string;
  date: string;
  uri: string;
  weightKg: number | null;
  measurements: BodyMeasurements;
};

type SavedReport = {
  beforeId: string;
  afterId: string;
  generatedAt: string;
  result: BodyProgressAnalysis;
};

const PHOTOS_KEY = 'macro-body-progress-photos-v1';
const REPORT_KEY = 'macro-body-progress-report-v1';
const AI_CONSENT_KEY = 'macro-body-progress-ai-consent-v1';
const AUTO_WEEKLY_KEY = 'macro-body-progress-auto-weekly-v1';

async function cleanupOrphanedProgressPhotos() {
  const documentDirectory = FileSystem.documentDirectory;
  if (!documentDirectory) return;
  const folder = `${documentDirectory}body-progress/`;
  try {
    const keys = await AsyncStorage.getAllKeys();
    const photoKeys = keys.filter((key) => key.startsWith('macro-body-progress-photos-v1:owner:'));
    const values = await AsyncStorage.multiGet(photoKeys);
    const fileNames = await FileSystem.readDirectoryAsync(folder);
    const orphaned = orphanedProgressPhotoUris(folder, fileNames, values.map(([, value]) => value));
    await Promise.allSettled(orphaned.map((uri) => FileSystem.deleteAsync(uri, { idempotent: true })));
  } catch {
    // Cleanup is best-effort; malformed or unreadable metadata never deletes files.
  }
}

function formatDate(date: string): string {
  return new Date(`${date}T12:00:00`).toLocaleDateString(uiLocale(), {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function apiMeasurements(measurements: BodyMeasurements) {
  return {
    waistCm: measurements.waist ?? null,
    hipsCm: measurements.hips ?? null,
    chestCm: measurements.chest ?? null,
    armCm: measurements.arm ?? null,
  };
}

function differenceDays(olderDate: string, newerDate: string): number {
  const older = new Date(`${olderDate}T12:00:00`).getTime();
  const newer = new Date(`${newerDate}T12:00:00`).getTime();
  return Math.max(0, Math.floor((newer - older) / 86_400_000));
}

function readAiError(error: unknown): string {
  if (error && typeof error === 'object' && 'data' in error) {
    const data = (error as { data?: { error?: string } }).data;
    if (data?.error) return data.error;
  }
  return tx('تعذر تحليل المقارنة الآن. تحقق من الاتصال وحاول مرة أخرى.');
}

export default function BodyProgressScreen() {
  useUiLanguage();
  const owner = usePrivateOwner();
  const PHOTOS_KEY = owner.key('macro-body-progress-photos-v1');
  const REPORT_KEY = owner.key('macro-body-progress-report-v1');
  const AI_CONSENT_KEY = owner.key('macro-body-progress-ai-consent-v1');
  const AUTO_WEEKLY_KEY = owner.key('macro-body-progress-auto-weekly-v1');
  const colors = useColors();
  const { isSignedIn } = useAuth();
  const { weightLogs, bodyLogs, personalProfile } = useMacro();
  const weightGoalEta = estimateWeightGoalEta(
    weightLogs,
    personalProfile?.targetWeightKg,
    personalProfile?.goal ?? 'maintain',
    todayKey(),
  );
  const measurementProgress = findStableWeightMeasurementProgress(weightLogs, bodyLogs, todayKey());
  const compareMutation = useAnalyzeBodyProgress({ request: { signal: owner.signal } });
  const [photos, setPhotos] = useState<ProgressPhoto[]>([]);
  const [report, setReport] = useState<SavedReport | null>(null);
  const [loadingSaved, setLoadingSaved] = useState(true);
  const [savingPhoto, setSavingPhoto] = useState(false);
  const [hasConsent, setHasConsent] = useState(false);
  const [autoWeekly, setAutoWeekly] = useState(false);
  const [accountRequired, setAccountRequired] = useState(false);
  useUnsavedWork('body-progress', savingPhoto);
  const autoAttemptedPair = useRef('');

  useEffect(() => {
    let active = true;
    AsyncStorage.multiGet([PHOTOS_KEY, REPORT_KEY, AI_CONSENT_KEY, AUTO_WEEKLY_KEY])
      .then(async ([savedPhotos, savedReport, savedConsent, savedAutoWeekly]) => {
        if (!active) return;
        if (savedPhotos[1]) {
          const parsed = JSON.parse(savedPhotos[1]) as ProgressPhoto[];
          if (Array.isArray(parsed)) setPhotos(parsed);
        }
        if (savedReport[1]) setReport(JSON.parse(savedReport[1]) as SavedReport);
        setHasConsent(savedConsent[1] === 'accepted');
        setAutoWeekly(savedAutoWeekly[1] === 'enabled');
        await cleanupOrphanedProgressPhotos();
      })
      .catch(() => {
        if (active) Alert.alert(tx('تعذر فتح السجل'), tx('أعد فتح الصفحة وحاول مرة أخرى.'));
      })
      .finally(() => {
        if (active) setLoadingSaved(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const beforePhoto = photos[1];
  const afterPhoto = photos[0];
  const pairIsCurrent = Boolean(
    beforePhoto &&
      afterPhoto &&
      report?.beforeId === beforePhoto.id &&
      report.afterId === afterPhoto.id,
  );
  const daysBetween = beforePhoto && afterPhoto
    ? differenceDays(beforePhoto.date, afterPhoto.date)
    : 0;

  const addPhoto = async (source: 'camera' | 'library') => {
    if (Platform.OS === 'web') {
      Alert.alert(tx('أضف الصور من الجوال'), tx('حفظ صور التقدم على الجهاز متاح من نسخة الجوال.'));
      return;
    }

    setSavingPhoto(true);
    try {
      const permission = source === 'camera'
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          tx('نحتاج إذنك'),
          source === 'camera'
            ? tx('اسمح باستخدام الكاميرا لالتقاط صورة التقدم.')
            : tx('اسمح باختيار صورة من مكتبة الصور.'),
        );
        return;
      }

      const result = source === 'camera'
        ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.8 })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
      if (result.canceled || !result.assets[0]) return;

      const asset = result.assets[0];
      if (!owner.active()) return;
      const optimized = await ImageManipulator.manipulateAsync(
        asset.uri,
        [{ resize: { width: Math.min(asset.width || 1200, 1200) } }],
        { compress: 0.72, format: ImageManipulator.SaveFormat.JPEG },
      );
      const documentDirectory = FileSystem.documentDirectory;
      if (!documentDirectory) throw new Error('Local photo storage is unavailable.');
      const folder = `${documentDirectory}body-progress/`;
      await FileSystem.makeDirectoryAsync(folder, { intermediates: true });
      const destination = `${folder}${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
      await FileSystem.copyAsync({ from: optimized.uri, to: destination });

      const today = todayKey();
      const photo: ProgressPhoto = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        date: today,
        uri: destination,
        weightKg: weightLogs.find((entry) => entry.date === today)?.kilograms ?? null,
        measurements: bodyLogs.find((entry) => entry.date === today)?.measurements ?? {},
      };
      const retained = [photo, ...photos];
      const next = retained.slice(0, 60);
      const evicted = retained.slice(60);
      if (!owner.active()) return;
      await AsyncStorage.setItem(PHOTOS_KEY, JSON.stringify(next));
      setPhotos(next);
      if (report && evicted.some((item) => item.id === report.beforeId || item.id === report.afterId)) {
        setReport(null);
        void AsyncStorage.removeItem(REPORT_KEY).catch(() => {});
      }
      await Promise.allSettled(evicted.map((item) => FileSystem.deleteAsync(item.uri, { idempotent: true })));
    } catch {
      Alert.alert(tx('تعذر حفظ الصورة'), tx('تحقق من مساحة الجهاز والصلاحيات ثم حاول مرة أخرى.'));
    } finally {
      setSavingPhoto(false);
    }
  };

  const removePhoto = (photo: ProgressPhoto) => {
    Alert.alert(tx('حذف صورة التقدم؟'), tx('سيتم حذف الصورة من سجل التطبيق على هذا الجهاز.'), [
      { text: tx('إلغاء'), style: 'cancel' },
      {
        text: tx('حذف'),
        style: 'destructive',
        onPress: () => {
          if (!owner.active()) return;
          void (async () => {
            const next = photos.filter((item) => item.id !== photo.id);
            try {
              await AsyncStorage.setItem(PHOTOS_KEY, JSON.stringify(next));
              await FileSystem.deleteAsync(photo.uri, { idempotent: true });
              setPhotos(next);
            } catch {
              Alert.alert(tx('تعذر الحذف'), tx('حاول مرة أخرى.'));
            }
          })();
        },
      },
    ]);
  };

  const comparePhotoPair = async (olderPhoto: ProgressPhoto, newerPhoto: ProgressPhoto) => {
    if (!owner.active()) return;
    if (isSignedIn !== true) {
      setAccountRequired(true);
      return;
    }
    setAccountRequired(false);
    try {
      const [beforeImage, afterImage] = await Promise.all([
        compressImageForUpload(olderPhoto.uri, { maxWidth: 1200, compress: 0.64 }),
        compressImageForUpload(newerPhoto.uri, { maxWidth: 1200, compress: 0.64 }),
      ]);
      const beforePhotoBase64 = beforeImage.base64;
      const afterPhotoBase64 = afterImage.base64;
      if (!beforePhotoBase64 || !afterPhotoBase64) throw new Error('Image processing did not return image data');
      if (!owner.active()) return;
      const result = await compareMutation.mutateAsync({
        data: {
          adultConfirmed: true,
          beforePhotoBase64,
          beforeMimeType: 'image/jpeg',
          afterPhotoBase64,
          afterMimeType: 'image/jpeg',
          beforeWeightKg: olderPhoto.weightKg,
          afterWeightKg: newerPhoto.weightKg,
          beforeMeasurements: apiMeasurements(olderPhoto.measurements),
          afterMeasurements: apiMeasurements(newerPhoto.measurements),
        },
      });
      const nextReport: SavedReport = {
        beforeId: olderPhoto.id,
        afterId: newerPhoto.id,
        generatedAt: new Date().toISOString(),
        result,
      };
      if (!owner.active()) return;
      await AsyncStorage.setItem(REPORT_KEY, JSON.stringify(nextReport));
      setReport(nextReport);
    } catch (error) {
      Alert.alert(tx('تعذر تحليل المقارنة'), readAiError(error));
    }
  };

  const compareLatestPhotos = async () => {
    if (!beforePhoto || !afterPhoto) {
      Alert.alert(tx('أضف صورتين أولًا'), tx('احفظ صورة حالية وصورة أقدم لمقارنة التقدم.'));
      return;
    }
    await comparePhotoPair(beforePhoto, afterPhoto);
  };

  const setWeeklyAnalysis = (enabled: boolean) => {
    if (!enabled) {
      void AsyncStorage.setItem(AUTO_WEEKLY_KEY, 'disabled')
        .then(() => {
          autoAttemptedPair.current = '';
          setAutoWeekly(false);
        })
        .catch(() => Alert.alert(tx('تعذر حفظ الإعداد'), tx('حاول مرة أخرى.')));
      return;
    }

    if (isSignedIn !== true) {
      setAccountRequired(true);
      return;
    }

    Alert.alert(
      tx('تفعيل المراجعة الأسبوعية التلقائية'),
      tx('عند فتح شاشة التقدم بعد 7 أيام، تُرسل أحدث صورتين وأرقامهما إلى OpenAI عبر Replit تلقائيًا. للبالغين 18+ فقط؛ بالمتابعة تؤكد أن عمرك 18 سنة أو أكثر. لا تُحفظ الصور في قاعدة بيانات التطبيق، والنتيجة إرشادية وقد تستخدم رصيد Replit.'),
      [
        { text: tx('إلغاء'), style: 'cancel' },
        {
          text: tx('تفعيل المراجعة التلقائية'),
          onPress: () => {
            if (!owner.active()) return;
            void AsyncStorage.multiSet([
              [AI_CONSENT_KEY, 'accepted'],
              [AUTO_WEEKLY_KEY, 'enabled'],
            ])
              .then(() => {
                autoAttemptedPair.current = '';
                setHasConsent(true);
                setAutoWeekly(true);
              })
              .catch(() => Alert.alert(tx('تعذر حفظ الموافقة'), tx('حاول مرة أخرى.')));
          },
        },
      ],
    );
  };

  const revokeAiConsent = () => {
    Alert.alert(
      tx('إلغاء موافقة الذكاء الاصطناعي؟'),
      tx('سيتوقف التحليل التلقائي ويُحذف آخر تقرير. تبقى الصور محفوظة على جهازك حتى تحذفها بنفسك.'),
      [
        { text: tx('إبقاء الموافقة'), style: 'cancel' },
        {
          text: tx('إلغاء الموافقة'),
          style: 'destructive',
          onPress: () => {
            if (!owner.active()) return;
            void AsyncStorage.multiRemove([AI_CONSENT_KEY, AUTO_WEEKLY_KEY, REPORT_KEY])
              .then(() => {
                autoAttemptedPair.current = '';
                setHasConsent(false);
                setAutoWeekly(false);
                setReport(null);
              })
              .catch(() => Alert.alert(tx('تعذر حفظ التغيير'), tx('حاول مرة أخرى.')));
          },
        },
      ],
    );
  };

  const requestCompare = () => {
    if (isSignedIn !== true) {
      setAccountRequired(true);
      return;
    }
    setAccountRequired(false);
    if (!hasConsent) {
      Alert.alert(
        tx('موافقة تحليل الصور'),
        tx('مقارنة الصور للبالغين (18+) فقط؛ بالمتابعة تؤكد أن عمرك 18 سنة أو أكثر. تُحلل الصورتان عبر OpenAI من خلال Replit لمقارنة التغيّر. لا تُحفظ الصور في قاعدة بيانات التطبيق. النتيجة إرشادية وليست تشخيصًا، وقد تستخدم رصيد Replit.'),
        [
          { text: tx('ليس الآن'), style: 'cancel' },
          {
            text: tx('مقارنة الصورتين'),
            onPress: () => {
              if (!owner.active()) return;
              void AsyncStorage.setItem(AI_CONSENT_KEY, 'accepted')
                .then(() => {
                  if (!owner.active()) return;
                  setHasConsent(true);
                  return compareLatestPhotos();
                })
                .catch(() => Alert.alert(tx('تعذر حفظ الموافقة'), tx('حاول مرة أخرى.')));
            },
          },
        ],
      );
      return;
    }
    void compareLatestPhotos();
  };

  useEffect(() => {
    if (
      loadingSaved ||
      !autoWeekly ||
      !hasConsent ||
      !beforePhoto ||
      !afterPhoto ||
      daysBetween < 7 ||
      compareMutation.isPending
    ) {
      return;
    }
    const pairKey = `${beforePhoto.id}:${afterPhoto.id}`;
    if (report?.beforeId === beforePhoto.id && report.afterId === afterPhoto.id) {
      autoAttemptedPair.current = pairKey;
      return;
    }
    if (autoAttemptedPair.current === pairKey) return;
    autoAttemptedPair.current = pairKey;
    void comparePhotoPair(beforePhoto, afterPhoto);
  }, [
    afterPhoto,
    autoWeekly,
    beforePhoto,
    compareMutation.isPending,
    daysBetween,
    hasConsent,
    loadingSaved,
    report,
  ]);

  return (
    <Page>
      <View style={logicalStyle(styles.topLine)}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tx('رجوع')}
          onPress={() => router.back()}
          style={logicalStyle([styles.backButton, { backgroundColor: colors.secondary }])}
        >
          <Feather name="arrow-right" size={18} color={colors.secondaryForeground} />
        </Pressable>
        <View style={logicalStyle(styles.titleWrap)}>
          <Heading title={tx('مقارنة التقدم')} subtitle={tx('صورك وأرقامك في مكان خاص على جهازك')} />
        </View>
      </View>

      <Card style={logicalStyle([styles.privacyCard, { backgroundColor: colors.accent }])}>
        <Feather name="lock" size={18} color={colors.accentForeground} />
        <Text style={logicalStyle([styles.privacyText, { color: colors.foreground }])}>
          {tx('الصور محفوظة على جهازك. لا تُرسل إلى الذكاء الاصطناعي إلا عندما تختار المقارنة وتوافق عليها. قد تشملها النسخ الاحتياطية للجهاز مثل iCloud حسب إعداداتك.')}</Text>
      </Card>

      {weightGoalEta ? (
        <Card style={logicalStyle(styles.addCard)}>
          <View style={logicalStyle(styles.sectionHeading)}>
            <Feather name={personalProfile?.goal === 'gain' ? 'trending-up' : 'trending-down'} size={18} color={colors.primary} />
            <Text style={logicalStyle([styles.helperText, { color: colors.foreground }])}>
              {tx('إذا استمر متوسطك الأسبوعي بهذا المعدل، قد تصل لهدفك تقريبًا بعد {0} أسبوعًا.', weightGoalEta.weeksRemaining)}
            </Text>
          </View>
          <Text style={logicalStyle([styles.subtleText, { color: colors.mutedForeground }])}>
            {tx('تقدير تقريبي من قياسات الوزن المسجلة، وليس موعدًا مضمونًا.')}
          </Text>
        </Card>
      ) : null}
      {measurementProgress ? (
        <Card style={logicalStyle([styles.addCard, { backgroundColor: colors.secondary }])}>
          <View style={logicalStyle(styles.sectionHeading)}>
            <Feather name="trending-down" size={18} color={colors.protein} />
            <Text style={logicalStyle([styles.helperText, { color: colors.secondaryForeground }])}>
              {tx(
                'الميزان شبه ثابت في قراءاتك، لكن قياس {0} انخفض {1} سم. هذا تقدم يستحق ملاحظته.',
                tx(measurementProgress.measurements[0].labelAr),
                measurementProgress.measurements[0].centimeters,
              )}
            </Text>
          </View>
          <Text style={logicalStyle([styles.subtleText, { color: colors.mutedForeground }])}>
            {tx('استندت المقارنة إلى 3 قراءات وزن أو أكثر وقياسين يفصل بينهما أسبوع على الأقل.')}
          </Text>
        </Card>
      ) : null}

      <Card style={logicalStyle(styles.addCard)}>
        <View style={logicalStyle(styles.sectionHeading)}>
          <SectionTitle>{tx('سجّل صورة جديدة')}</SectionTitle>
          <Text style={logicalStyle([styles.subtleText, { color: colors.mutedForeground }])}>
            {formatDate(todayKey())}
          </Text>
        </View>
        <Text style={logicalStyle([styles.helperText, { color: colors.mutedForeground }])}>
          {tx('ثبّت الإضاءة والوقفة قدر الإمكان. أضف الوزن والقياسات من صفحة التقدم لتظهر مع الصورة.')}</Text>
        <View style={logicalStyle(styles.photoActions)}>
          <ActionButton
            title={savingPhoto ? tx('جارٍ حفظ الصورة') : tx('التقط صورة')}
            onPress={() => void addPhoto('camera')}
            disabled={savingPhoto}
            icon={<Feather name="camera" size={17} color={colors.primaryForeground} />}
            testID="take-progress-photo"
          />
          <ActionButton
            title={tx('اختر من الصور')}
            onPress={() => void addPhoto('library')}
            secondary
            disabled={savingPhoto}
            icon={<Feather name="image" size={17} color={colors.secondaryForeground} />}
            testID="pick-progress-photo"
          />
        </View>
      </Card>

      <View style={logicalStyle(styles.sectionHeading)}>
        <SectionTitle>{tx('سجل الصور')}</SectionTitle>
        <Text style={logicalStyle([styles.subtleText, { color: colors.mutedForeground }])}>{photos.length} {tx(' صورة')}</Text>
      </View>
      {loadingSaved ? (
        <Card style={logicalStyle(styles.centerCard)}>
          <ActivityIndicator color={colors.primary} />
        </Card>
      ) : photos.length === 0 ? (
        <Card style={logicalStyle(styles.centerCard)}>
          <Feather name="camera" size={22} color={colors.mutedForeground} />
          <Text style={logicalStyle([styles.emptyTitle, { color: colors.foreground }])}>{tx('ابدأ بأول صورة')}</Text>
          <Text style={logicalStyle([styles.helperText, { color: colors.mutedForeground }])}>
            {tx('لن تظهر صورتك لأحد. يمكنك حذفها من هذا الجهاز في أي وقت.')}</Text>
        </Card>
      ) : (
        photos.map((photo) => (
          <Card key={photo.id} style={logicalStyle(styles.photoRow)}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={tx('حذف الصورة')}
              onPress={() => removePhoto(photo)}
              style={logicalStyle(styles.deleteButton)}
            >
              <Feather name="trash-2" size={16} color={colors.destructive} />
            </Pressable>
            <View style={logicalStyle(styles.photoMeta)}>
              <Text style={logicalStyle([styles.photoDate, { color: colors.foreground }])}>{formatDate(photo.date)}</Text>
              <Text style={logicalStyle([styles.subtleText, { color: colors.mutedForeground }])}>
                {photo.weightKg === null ? tx('لم يسجل وزن في هذا اليوم') : tx('{0} كغ', photo.weightKg.toFixed(1))}
              </Text>
            </View>
            <Image
              source={{ uri: photo.uri }}
              contentFit="cover"
              style={logicalStyle([styles.thumbnail, { backgroundColor: colors.border }])}
            />
          </Card>
        ))
      )}

      <Card style={logicalStyle(styles.compareCard)}>
        <View style={logicalStyle(styles.sectionHeading)}>
          <SectionTitle>{tx('مراجعة الأسبوع')}</SectionTitle>
          <Feather name="activity" size={18} color={colors.primary} />
        </View>
        {accountRequired ? (
          <View style={logicalStyle([styles.accountRequired, { backgroundColor: colors.secondary }])}>
            <Text style={logicalStyle([styles.helperText, { color: colors.foreground }])}>
              {tx('أنشئ حسابًا مجانيًا لحفظ سجلّك ومزامنته واستخدام ميزات الذكاء الاصطناعي.')}
            </Text>
            <ActionButton
              title={tx('إنشاء حساب مجاني')}
              onPress={() => router.push('/sign-up')}
              secondary
              testID="progress-create-account"
            />
          </View>
        ) : null}
        <View style={logicalStyle([styles.autoWeeklyRow, { borderColor: colors.border }])}>
          <View style={logicalStyle(styles.autoWeeklyCopy)}>
            <Text style={logicalStyle([styles.autoWeeklyTitle, { color: colors.foreground }])}>{tx('تحليل تلقائي أسبوعي')}</Text>
            <Text style={logicalStyle([styles.subtleText, { color: colors.mutedForeground, textAlign: 'right' }])}>
              {tx('يعمل عند فتح شاشة التقدم فقط، بعد 7 أيام وموافقتك.')}</Text>
          </View>
          <Switch
            accessibilityLabel={tx('تفعيل التحليل الأسبوعي التلقائي')}
            value={autoWeekly}
            onValueChange={setWeeklyAnalysis}
            trackColor={{ false: colors.muted, true: colors.primary }}
            thumbColor={colors.card}
            testID="toggle-weekly-analysis"
          />
        </View>
        {hasConsent ? (
          <Pressable
            accessibilityRole="button"
            disabled={compareMutation.isPending}
            onPress={revokeAiConsent}
            style={logicalStyle(styles.revokeConsentButton)}
            testID="revoke-ai-consent"
          >
            <Text style={logicalStyle([styles.revokeConsentText, { color: colors.destructive }])}>
              {tx('إلغاء الموافقة وحذف تقرير الذكاء الاصطناعي')}</Text>
          </Pressable>
        ) : null}
        {beforePhoto && afterPhoto ? (
          <>
            <View style={logicalStyle(styles.comparisonPhotos)}>
              <View style={logicalStyle(styles.comparisonPhoto)}>
                <Image
                  source={{ uri: afterPhoto.uri }}
                  contentFit="cover"
                  style={logicalStyle([styles.comparisonImage, { backgroundColor: colors.border }])}
                />
                <Text style={logicalStyle([styles.photoCaption, { color: colors.foreground }])}>{tx('الأحدث · ')}{formatDate(afterPhoto.date)}</Text>
              </View>
              <View style={logicalStyle(styles.comparisonPhoto)}>
                <Image
                  source={{ uri: beforePhoto.uri }}
                  contentFit="cover"
                  style={logicalStyle([styles.comparisonImage, { backgroundColor: colors.border }])}
                />
                <Text style={logicalStyle([styles.photoCaption, { color: colors.foreground }])}>{tx('الأقدم · ')}{formatDate(beforePhoto.date)}</Text>
              </View>
            </View>
            <Text style={logicalStyle([styles.helperText, { color: colors.mutedForeground }])}>
              {tx('بين الصورتين ')}{daysBetween} {tx(' يوم. الأفضل أن تفصل بينهما 7 أيام أو أكثر للمراجعة الأسبوعية.')}</Text>
            <WeightComparison
              before={beforePhoto.weightKg}
              after={afterPhoto.weightKg}
              colors={colors}
            />
            <MeasurementComparison
              before={beforePhoto.measurements}
              after={afterPhoto.measurements}
              colors={colors}
            />
            <ActionButton
              title={compareMutation.isPending ? tx('جارٍ تحليل الصورتين') : tx('حلّل المقارنة بالذكاء الاصطناعي')}
              onPress={requestCompare}
              disabled={compareMutation.isPending || loadingSaved}
              icon={
                compareMutation.isPending
                  ? <ActivityIndicator color={colors.primaryForeground} />
                  : <Feather name="zap" size={17} color={colors.primaryForeground} />
              }
              testID="analyze-progress-photos"
            />
            <Text style={logicalStyle([styles.subtleText, { color: colors.mutedForeground, textAlign: 'right' }])}>
              {tx('لا ترفع صور الأطفال أو القاصرين. قد تختلف نتيجة الصورة بسبب الإضاءة والوقفة.')}</Text>
          </>
        ) : (
          <Text style={logicalStyle([styles.helperText, { color: colors.mutedForeground }])}>
            {tx('أضف صورتين على الأقل. تظهر هنا المقارنة بين أحدث صورة والصورة السابقة لها.')}</Text>
        )}
      </Card>

      {pairIsCurrent && report ? (
        <Card style={logicalStyle(styles.reportCard)}>
          <View style={logicalStyle(styles.sectionHeading)}>
            <Text style={logicalStyle([styles.reportDate, { color: colors.mutedForeground }])}>
              {new Date(report.generatedAt).toLocaleDateString(uiLocale())}
            </Text>
            <SectionTitle>{tx('ملخص الذكاء الاصطناعي')}</SectionTitle>
          </View>
          <Text style={logicalStyle([styles.reportSummary, { color: colors.foreground }])}>{report.result.summary}</Text>
          {report.result.observations.map((observation, index) => (
            <View key={`${index}-${observation}`} style={logicalStyle([styles.observation, { borderTopColor: colors.border }])}>
              <Text style={logicalStyle([styles.observationText, { color: colors.foreground }])}>{observation}</Text>
              <Feather name="check-circle" size={16} color={colors.protein} />
            </View>
          ))}
          <View style={logicalStyle([styles.focusBox, { backgroundColor: colors.secondary }])}>
            <Text style={logicalStyle([styles.focusText, { color: colors.secondaryForeground }])}>{report.result.focus}</Text>
            <Text style={logicalStyle([styles.focusLabel, { color: colors.mutedForeground }])}>{tx('تركيز الأسبوع القادم')}</Text>
          </View>
          <Text style={logicalStyle([styles.subtleText, { color: colors.mutedForeground, textAlign: 'right' }])}>
            {report.result.disclaimer}
          </Text>
        </Card>
      ) : null}
    </Page>
  );
}

function WeightComparison({
  before,
  after,
  colors,
}: {
  before: number | null;
  after: number | null;
  colors: ReturnType<typeof useColors>;
}) {
  useUiLanguage();
  if (before === null || after === null) {
    return (
      <Text style={logicalStyle([styles.helperText, { color: colors.mutedForeground }])}>
        {tx('سجّل وزنك في صفحة التقدم في يوم التقاط كل صورة لمقارنة الأرقام.')}</Text>
    );
  }
  const change = after - before;
  return (
    <View style={logicalStyle([styles.weightSummary, { backgroundColor: colors.secondary }])}>
      <Text style={logicalStyle([styles.weightChange, { color: colors.secondaryForeground }])}>
        {change > 0 ? '+' : ''}{change.toFixed(1)} {tx(' كغ')}</Text>
      <Text style={logicalStyle([styles.helperText, { color: colors.mutedForeground }])}>
        {before.toFixed(1)} ← {after.toFixed(1)} {tx(' كغ')}</Text>
    </View>
  );
}

function MeasurementComparison({
  before,
  after,
  colors,
}: {
  before: BodyMeasurements;
  after: BodyMeasurements;
  colors: ReturnType<typeof useColors>;
}) {
  useUiLanguage();
  const measurements: Array<{ label: string; key: keyof BodyMeasurements }> = [
    { label: tx('الخصر'), key: 'waist' },
    { label: tx('الورك'), key: 'hips' },
    { label: tx('الصدر'), key: 'chest' },
    { label: tx('الذراع'), key: 'arm' },
  ];
  const changes = measurements.flatMap(({ label, key }) => {
    const from = before[key];
    const to = after[key];
    return typeof from === 'number' && typeof to === 'number'
      ? [{ label, change: to - from, from, to }]
      : [];
  });

  if (changes.length === 0) {
    return (
      <Text style={logicalStyle([styles.helperText, { color: colors.mutedForeground }])}>
        {tx('سجّل قياسًا في يوم كل صورة لعرض الفرق في المقاسات.')}</Text>
    );
  }

  return (
    <View style={logicalStyle(styles.measurementChanges)}>
      <Text style={logicalStyle([styles.measurementHeading, { color: colors.mutedForeground }])}>{tx('تغيّر القياسات')}</Text>
      <View style={logicalStyle(styles.measurementGrid)}>
        {changes.map(({ label, change, from, to }) => (
          <View key={label} style={logicalStyle([styles.measurementCell, { backgroundColor: colors.secondary }])}>
            <Text style={logicalStyle([styles.measurementDelta, { color: colors.secondaryForeground }])}>
              {change > 0 ? '+' : ''}{change.toFixed(1)} {tx(' سم')}</Text>
            <Text style={logicalStyle([styles.measurementValues, { color: colors.mutedForeground }])}>
              {from.toFixed(1)} ← {to.toFixed(1)}
            </Text>
            <Text style={logicalStyle([styles.measurementLabel, { color: colors.mutedForeground }])}>{label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  topLine: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10 },
  titleWrap: { flex: 1 },
  backButton: { width: 38, height: 38, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  privacyCard: { flexDirection: 'row-reverse', gap: 10, alignItems: 'center' },
  privacyText: { flex: 1, textAlign: 'right', fontSize: 12, lineHeight: 18 },
  addCard: { gap: 13 },
  sectionHeading: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  helperText: { textAlign: 'right', fontSize: 12, lineHeight: 19 },
  subtleText: { fontSize: 11 },
  photoActions: { gap: 9 },
  centerCard: { minHeight: 135, alignItems: 'center', justifyContent: 'center', gap: 9 },
  emptyTitle: { fontSize: 15, fontWeight: '800' },
  photoRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12 },
  thumbnail: { width: 58, height: 58, borderRadius: 15 },
  photoMeta: { flex: 1, alignItems: 'flex-end', gap: 5 },
  photoDate: { fontSize: 14, fontWeight: '700', textAlign: 'right' },
  deleteButton: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  compareCard: { gap: 14 },
  accountRequired: { gap: 10, borderRadius: 14, padding: 12 },
  autoWeeklyRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10, paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth },
  autoWeeklyCopy: { flex: 1, alignItems: 'flex-end', gap: 4 },
  autoWeeklyTitle: { textAlign: 'right', fontSize: 12, fontWeight: '800' },
  revokeConsentButton: { alignSelf: 'flex-end', minHeight: 34, justifyContent: 'center' },
  revokeConsentText: { fontSize: 11, fontWeight: '700', textAlign: 'right' },
  comparisonPhotos: { flexDirection: 'row-reverse', gap: 9 },
  comparisonPhoto: { flex: 1, gap: 6 },
  comparisonImage: { height: 184, borderRadius: 16 },
  photoCaption: { fontSize: 10, textAlign: 'right' },
  weightSummary: { borderRadius: 14, padding: 12, alignItems: 'flex-end', gap: 4 },
  weightChange: { fontSize: 18, fontWeight: '800' },
  measurementChanges: { gap: 8 },
  measurementHeading: { textAlign: 'right', fontSize: 11, fontWeight: '700' },
  measurementGrid: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 7 },
  measurementCell: { flexBasis: '48%', flexGrow: 1, borderRadius: 13, padding: 9, gap: 3, alignItems: 'flex-end' },
  measurementDelta: { fontSize: 13, fontWeight: '800' },
  measurementValues: { fontSize: 10 },
  measurementLabel: { fontSize: 10, fontWeight: '700' },
  reportCard: { gap: 13 },
  reportDate: { fontSize: 11 },
  reportSummary: { textAlign: 'right', fontSize: 14, lineHeight: 23, fontWeight: '700' },
  observation: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 11, flexDirection: 'row-reverse', alignItems: 'flex-start', gap: 9 },
  observationText: { flex: 1, textAlign: 'right', fontSize: 13, lineHeight: 21 },
  focusBox: { borderRadius: 16, padding: 13, gap: 5 },
  focusText: { textAlign: 'right', fontSize: 13, lineHeight: 21, fontWeight: '700' },
  focusLabel: { textAlign: 'right', fontSize: 10 },
});
