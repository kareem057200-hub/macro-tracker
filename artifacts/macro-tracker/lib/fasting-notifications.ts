import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { tx } from '@/lib/i18n';

export async function scheduleFastingReminder(endsAt: number) {
  if (Platform.OS === 'web' || !Number.isFinite(endsAt) || endsAt <= Date.now()) return null;
  let permission = await Notifications.getPermissionsAsync();
  if (!permission.granted && permission.canAskAgain) {
    permission = await Notifications.requestPermissionsAsync();
  }
  if (!permission.granted) return null;
  return Notifications.scheduleNotificationAsync({
    content: {
      title: tx('انتهى وقت الصيام الذي اخترته'),
      body: tx('انتهى المؤقت. يمكنك إنهاؤه أو تناول الطعام عندما يناسبك.'),
      data: { kind: 'fasting_timer' },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: Math.max(1, Math.ceil((endsAt - Date.now()) / 1000)),
      repeats: false,
    },
  });
}

export async function cancelFastingReminder(notificationId?: string) {
  if (Platform.OS === 'web' || !notificationId) return;
  await Notifications.cancelScheduledNotificationAsync(notificationId);
}
