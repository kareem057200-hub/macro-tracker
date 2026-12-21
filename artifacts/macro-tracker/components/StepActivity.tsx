import AsyncStorage from '@react-native-async-storage/async-storage';
import { Feather } from '@/components/SafeFeather';
import { Card } from '@/components/MacroUI';
import { useColors } from '@/hooks/useColors';
import { usePrivateOwner } from '@/hooks/usePrivateOwner';
import { useI18n, logicalStyle, useUiLanguage } from '@/lib/i18n';
import { installHealthConnect, readAndroidSteps, requestAndroidStepPermission } from '@/lib/health-connect';
import { parseDecimalInput } from '@/lib/number-input';
import { Pedometer } from 'expo-sensors';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState, Linking, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Alert } from '@/lib/alert';
import { AppText as Text } from '@/components/AppTypography';

const STEP_GOAL_KEY = 'macro.steps.goal.v1';
const DEFAULT_STEP_GOAL = 5000;

type StepStatus = 'checking' | 'needsPermission' | 'granted' | 'denied' | 'unavailable' | 'providerMissing' | 'providerUpdateRequired' | 'unsupportedAndroidVersion' | 'error';
type StepActivityValue = {
  steps: number | null;
  goal: number;
  status: StepStatus;
  canAskAgain: boolean;
  refreshing: boolean;
  refresh: () => Promise<void>;
  requestPermission: () => Promise<void>;
  saveGoal: (goal: number) => Promise<boolean>;
};

const StepActivityContext = createContext<StepActivityValue | null>(null);

function localDayStart(now: Date) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  return start;
}

export function StepActivityProvider({ children }: { children: ReactNode }) {
  const owner = usePrivateOwner();
  const goalKey = owner.key(STEP_GOAL_KEY);
  const [steps, setSteps] = useState<number | null>(null);
  const [goalState, setGoalState] = useState<{ ownerKey: string; value: number }>({
    ownerKey: goalKey,
    value: DEFAULT_STEP_GOAL,
  });
  const goal = goalState.ownerKey === goalKey ? goalState.value : DEFAULT_STEP_GOAL;
  const [status, setStatus] = useState<StepStatus>(
    Platform.OS === 'ios' || Platform.OS === 'android' ? 'checking' : 'unavailable',
  );
  const [canAskAgain, setCanAskAgain] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const refresh = useCallback(async () => {
    if (Platform.OS === 'android') {
      setRefreshing(true);
      try {
        const result = await readAndroidSteps();
        setCanAskAgain(true);
        if (result.status === 'granted') {
          setSteps(result.steps);
          setStatus('granted');
        } else {
          setSteps(null);
          setStatus(result.status);
        }
      } catch {
        setStatus('error');
      } finally {
        setRefreshing(false);
      }
      return;
    }
    if (Platform.OS !== 'ios') {
      setStatus('unavailable');
      return;
    }

    setRefreshing(true);
    try {
      const permission = await Pedometer.getPermissionsAsync();
      setCanAskAgain(permission.canAskAgain);
      if (!permission.granted) {
        setStatus(permission.canAskAgain ? 'needsPermission' : 'denied');
        return;
      }

      const available = await Pedometer.isAvailableAsync();
      if (!available) {
        setStatus('unavailable');
        return;
      }

      const now = new Date();
      const result = await Pedometer.getStepCountAsync(localDayStart(now), now);
      setSteps(Math.max(0, Math.floor(result.steps)));
      setStatus('granted');
    } catch {
      setStatus('error');
    } finally {
      setRefreshing(false);
    }
  }, []);

  const requestPermission = useCallback(async () => {
    if (Platform.OS === 'android') {
      setStatus('checking');
      try {
        const result = await requestAndroidStepPermission();
        setCanAskAgain(true);
        if (result.status === 'granted') {
          setSteps(result.steps);
          setStatus('granted');
        } else {
          setSteps(null);
          setStatus(result.status);
        }
      } catch {
        setStatus('error');
      }
      return;
    }
    if (Platform.OS !== 'ios') return;
    setStatus('checking');
    try {
      const permission = await Pedometer.requestPermissionsAsync();
      setCanAskAgain(permission.canAskAgain);
      if (!permission.granted) {
        setStatus(permission.canAskAgain ? 'needsPermission' : 'denied');
        return;
      }
      await refresh();
    } catch {
      setStatus('error');
    }
  }, [refresh]);

  const saveGoal = useCallback(async (nextGoal: number) => {
    if (!Number.isInteger(nextGoal) || nextGoal < 500 || nextGoal > 100000) return false;
    try {
      await AsyncStorage.setItem(goalKey, String(nextGoal));
      setGoalState({ ownerKey: goalKey, value: nextGoal });
      return true;
    } catch {
      return false;
    }
  }, [goalKey]);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(goalKey)
      .then((value) => {
        const parsed = Number(value);
        if (active) setGoalState({
          ownerKey: goalKey,
          value: Number.isInteger(parsed) && parsed >= 500 && parsed <= 100000 ? parsed : DEFAULT_STEP_GOAL,
        });
      })
      .catch(() => {});
    if (Platform.OS === 'ios' || Platform.OS === 'android') void refresh();
    return () => {
      active = false;
    };
  }, [goalKey, refresh]);

  useEffect(() => {
    if (Platform.OS !== 'ios' && Platform.OS !== 'android') return;
    const appStateSubscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') void refresh();
    });
    const interval = setInterval(() => {
      if (AppState.currentState === 'active') void refresh();
    }, 5 * 60 * 1000);
    return () => {
      appStateSubscription.remove();
      clearInterval(interval);
    };
  }, [refresh]);

  const value = useMemo(
    () => ({ steps, goal, status, canAskAgain, refreshing, refresh, requestPermission, saveGoal }),
    [steps, goal, status, canAskAgain, refreshing, refresh, requestPermission, saveGoal],
  );

  return <StepActivityContext.Provider value={value}>{children}</StepActivityContext.Provider>;
}

export function useStepActivity() {
  const value = useContext(StepActivityContext);
  if (!value) throw new Error('useStepActivity must be used inside StepActivityProvider');
  return value;
}

export function StepActivityCard({ editableGoal = false }: { editableGoal?: boolean }) {
  useUiLanguage();
  const colors = useColors();
  const { t, formatNumber } = useI18n();
  const { steps, goal, status, canAskAgain, refreshing, refresh, requestPermission, saveGoal } = useStepActivity();
  const [goalDraft, setGoalDraft] = useState<string | null>(null);
  const [goalMessage, setGoalMessage] = useState('');
  const progress = steps === null ? 0 : Math.min(steps / Math.max(goal, 1), 1);

  if (Platform.OS === 'web') return null;

  const saveStepGoal = async () => {
    const parsed = parseDecimalInput(goalDraft ?? String(goal));
    if (!Number.isInteger(parsed) || parsed === null || parsed < 500 || parsed > 100000) {
      setGoalMessage(t('steps.goalRange'));
      return;
    }
    const saved = await saveGoal(parsed);
    setGoalMessage(saved ? t('steps.saved') : t('steps.saveFailed'));
    if (saved) setGoalDraft(null);
  };

  const permissionMessage = status === 'checking'
    ? t('steps.loading')
    : status === 'providerMissing'
      ? t('steps.healthConnectMissing')
      : status === 'providerUpdateRequired'
        ? t('steps.healthConnectUpdateRequired')
        : status === 'unsupportedAndroidVersion'
          ? t('steps.healthConnectUnsupportedAndroid')
    : status === 'denied' && !canAskAgain
      ? t('steps.denied')
      : status === 'unavailable'
        ? t('steps.unavailable')
        : status === 'error'
          ? t('steps.error')
          : t('steps.permission');
  const goalEditor = editableGoal ? (
    <>
      <View style={logicalStyle(styles.goalRow)}>
        <TextInput
          accessibilityLabel={t('steps.goal')}
          keyboardType="number-pad"
          onChangeText={(value) => {
            setGoalDraft(value);
            setGoalMessage('');
          }}
          placeholder={String(DEFAULT_STEP_GOAL)}
          selectTextOnFocus
          style={logicalStyle([styles.goalInput, { backgroundColor: colors.background, borderColor: colors.border, color: colors.foreground }])}
          testID="step-goal-input"
          value={goalDraft ?? String(goal)}
        />
        <Pressable
          accessibilityRole="button"
          onPress={() => void saveStepGoal()}
          testID="save-step-goal"
          style={logicalStyle(({ pressed }) => [styles.saveButton, { backgroundColor: colors.primary, opacity: pressed ? 0.78 : 1 }])}
        >
          <Feather name="check" size={15} color={colors.primaryForeground} />
          <Text style={logicalStyle([styles.saveText, { color: colors.primaryForeground }])}>{t('steps.saveGoal')}</Text>
        </Pressable>
      </View>
      {goalMessage ? <Text accessibilityLiveRegion="polite" style={logicalStyle([styles.feedback, { color: goalMessage === t('steps.saved') ? colors.primary : colors.destructive }])}>{goalMessage}</Text> : null}
    </>
  ) : null;
  const handlePermissionAction = async () => {
    if (status === 'providerMissing' || status === 'providerUpdateRequired') {
      try {
        await installHealthConnect();
      } catch {
        Alert.alert(t('steps.settingsError'));
      }
      return;
    }
    if (Platform.OS === 'android') {
      await requestPermission();
      return;
    }
    if (canAskAgain) {
      await requestPermission();
      return;
    }
    try {
      await Linking.openSettings();
    } catch {
      Alert.alert(t('steps.settingsError'));
    }
  };

  return (
    <Card style={logicalStyle(styles.card)}>
      <View style={logicalStyle(styles.header)}>
        <View style={logicalStyle([styles.icon, { backgroundColor: colors.secondary }])}>
          <Feather name="activity" size={17} color={colors.primary} />
        </View>
        <View style={logicalStyle(styles.headerCopy)}>
          <Text style={logicalStyle([styles.title, { color: colors.foreground }])}>{t('steps.title')}</Text>
          <Text style={logicalStyle([styles.subtitle, { color: colors.mutedForeground }])}>
            {Platform.OS === 'android' ? t('steps.androidSource') : t('steps.source')}
          </Text>
        </View>
        {status === 'granted' ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('steps.refresh')}
            disabled={refreshing}
            onPress={() => void refresh()}
            testID="refresh-steps"
            style={logicalStyle(styles.iconButton)}
          >
            <Feather name="refresh-cw" size={16} color={colors.primary} />
          </Pressable>
        ) : null}
      </View>

      {status === 'granted' && steps !== null ? (
        <>
          <View style={logicalStyle(styles.reading)}>
            <Text style={logicalStyle([styles.stepCount, { color: colors.foreground }])}>
              {formatNumber(steps)} <Text style={logicalStyle([styles.stepUnit, { color: colors.mutedForeground }])}>{t('steps.unit')}</Text>
            </Text>
            <Text style={logicalStyle([styles.goalCaption, { color: colors.mutedForeground }])}>
              {t('steps.progress', { current: formatNumber(steps), goal: formatNumber(goal) })}
            </Text>
          </View>
          <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: goal, now: Math.min(steps, goal) }} style={logicalStyle([styles.track, { backgroundColor: colors.muted }])}>
            <View style={logicalStyle([styles.progress, { width: `${progress * 100}%`, backgroundColor: colors.primary }])} />
          </View>
          <Text style={logicalStyle([styles.caption, { color: colors.mutedForeground }])}>
            {Platform.OS === 'android' ? t('steps.deviceOnlyAndroid') : t('steps.deviceOnly')}
          </Text>
        </>
      ) : (
        <>
          <Text accessibilityLiveRegion="polite" style={logicalStyle([styles.caption, { color: colors.mutedForeground }])}>{permissionMessage}</Text>
          {status !== 'unavailable' && status !== 'checking' && status !== 'unsupportedAndroidVersion' ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => void handlePermissionAction()}
              testID={canAskAgain ? 'enable-step-access' : 'open-step-settings'}
              style={logicalStyle(({ pressed }) => [styles.permissionButton, { backgroundColor: colors.secondary, opacity: pressed ? 0.78 : 1 }])}
            >
              <Feather name={canAskAgain ? 'activity' : 'settings'} size={15} color={colors.secondaryForeground} />
              <Text style={logicalStyle([styles.permissionText, { color: colors.secondaryForeground }])}>
                {status === 'providerMissing'
                  ? t('steps.installHealthConnect')
                  : status === 'providerUpdateRequired'
                    ? t('steps.updateHealthConnect')
                    : Platform.OS === 'android'
                      ? t('steps.enableHealthConnect')
                      : canAskAgain
                        ? t('steps.enable')
                        : t('steps.openSettings')}
              </Text>
            </Pressable>
          ) : null}
        </>
      )}
      {goalEditor}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: 12, paddingVertical: 15 },
  header: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10 },
  icon: { width: 39, height: 39, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  headerCopy: { flex: 1, alignItems: 'flex-end', gap: 3 },
  title: { fontSize: 15, fontWeight: '800', textAlign: 'right' },
  subtitle: { fontSize: 10, lineHeight: 15, textAlign: 'right' },
  iconButton: { padding: 8 },
  reading: { flexDirection: 'row-reverse', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 },
  stepCount: { fontSize: 25, fontWeight: '800', textAlign: 'right' },
  stepUnit: { fontSize: 12, fontWeight: '600' },
  goalCaption: { fontSize: 11, fontWeight: '700', textAlign: 'left' },
  track: { height: 8, borderRadius: 4, overflow: 'hidden', flexDirection: 'row-reverse' },
  progress: { height: '100%', borderRadius: 4 },
  caption: { fontSize: 11, lineHeight: 17, textAlign: 'right' },
  goalRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8 },
  goalInput: { flex: 1, minHeight: 44, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, textAlign: 'right', fontSize: 14 },
  saveButton: { minHeight: 42, borderRadius: 12, paddingHorizontal: 12, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 6 },
  saveText: { fontSize: 11, fontWeight: '800' },
  permissionButton: { minHeight: 42, borderRadius: 13, paddingHorizontal: 14, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 8 },
  permissionText: { fontSize: 12, fontWeight: '800' },
  feedback: { fontSize: 11, fontWeight: '700', textAlign: 'right' },
});
