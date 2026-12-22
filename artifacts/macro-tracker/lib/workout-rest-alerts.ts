import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { tx } from '@/lib/i18n';

export const WORKOUT_REST_CHANNEL = 'workout-rest-alerts-v1';

export type WorkoutRestAlertResult =
  | { kind: 'scheduled'; notificationId: string }
  | { kind: 'permission-denied'; canAskAgain: boolean }
  | { kind: 'unsupported' };

export async function scheduleWorkoutRestAlert(endsAt: number, workoutId?: string): Promise<WorkoutRestAlertResult> {
  if (Platform.OS === 'web' || !Number.isFinite(endsAt)) return { kind: 'unsupported' };

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(WORKOUT_REST_CHANNEL, {
      name: tx('تنبيهات راحة التمرين'),
      importance: Notifications.AndroidImportance.HIGH,
      sound: 'default',
      vibrationPattern: [0, 350, 150, 350, 150, 350],
    });
  }

  let permission = await Notifications.getPermissionsAsync();
  if (!permission.granted && permission.canAskAgain) {
    permission = await Notifications.requestPermissionsAsync();
  }
  if (!permission.granted) return { kind: 'permission-denied', canAskAgain: permission.canAskAgain };

  const notificationId = await Notifications.scheduleNotificationAsync({
    content: {
      title: tx('انتهى وقت الراحة'),
      body: tx('ابدأ المجموعة التالية.'),
      sound: 'default',
      data: { kind: 'workout_rest', ...(workoutId ? { workoutId } : {}) },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      // Permission prompts can take several seconds; retain the original end time.
      seconds: Math.max(1, Math.ceil((endsAt - Date.now()) / 1000)),
      repeats: false,
      ...(Platform.OS === 'android' ? { channelId: WORKOUT_REST_CHANNEL } : {}),
    },
  });
  return { kind: 'scheduled', notificationId };
}

export async function findScheduledWorkoutRestAlert(workoutId: string): Promise<string | null> {
  if (Platform.OS === 'web' || !workoutId) return null;
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const match = scheduled.find((request) =>
    request.content.data?.kind === 'workout_rest' &&
    request.content.data?.workoutId === workoutId,
  );
  return match?.identifier ?? null;
}

export async function cancelWorkoutRestAlert(notificationId: string): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(notificationId);
}
