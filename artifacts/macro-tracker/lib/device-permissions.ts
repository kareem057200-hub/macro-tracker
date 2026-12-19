import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { registerPushDevice, unregisterPushDevice } from '@workspace/api-client-react';
// Dependency-free bridge (keeps this module runnable in node tests); lib/i18n.tsx installs the translator.
const tx = (source: string, ...values: unknown[]): string => {
  const t = (globalThis as { __macrosTx?: (s: string, ...v: unknown[]) => string }).__macrosTx;
  return t ? t(source, ...values) : source.replace(/\{(\d+)\}/g, (m, i) => (Number(i) < values.length ? String(values[Number(i)]) : m));
};

export const PUSH_TOKEN_KEY = 'macro-opted-in-push-token-v1';
export const PUSH_TOKEN_OWNER_KEY = 'macro-opted-in-push-owner-v1';

/** OS permission and server registration are separate; only persist success. */
export async function enableDevicePush(userId: string): Promise<string> {
  if (!userId) throw new Error(tx('سجّل الدخول لتفعيل إشعارات هذا الجهاز.'));
  if (Platform.OS === 'web' || Constants.executionEnvironment === ExecutionEnvironment.StoreClient) {
    throw new Error(tx('فعّل الإشعارات من نسخة التطبيق المثبتة، وليس معاينة الويب أو Expo Go.'));
  }
  const projectId = Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId;
  if (!projectId) throw new Error(tx('هذه النسخة غير مرتبطة بمشروع إشعارات. حدّث إلى نسخة التطبيق المثبتة الجديدة.'));
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: tx('إشعارات ماكروز'),
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
    });
  }
  const current = await Notifications.getPermissionsAsync();
  if (!current.granted && !current.canAskAgain) {
    throw new Error(tx('إذن الإشعارات مرفوض. اضغط إعدادات الهاتف لتفعيله يدويًا.'));
  }
  const permission = current.granted ? current : await Notifications.requestPermissionsAsync();
  if (!permission.granted) throw new Error(tx('لم تسمح بالإشعارات. يمكنك تفعيلها لاحقًا؛ التطبيق يعمل دونها.'));
  let token: string;
  try {
    token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
    await registerPushDevice({ token, platform: Platform.OS === 'ios' ? 'ios' : 'android' });
  } catch {
    throw new Error(tx('سُمِح بالإشعارات، لكن تعذر تسجيل الجهاز لاستقبالها. تحقق من الإنترنت ثم أعد المحاولة.'));
  }
  try {
    await AsyncStorage.setItem(PUSH_TOKEN_OWNER_KEY, userId);
    await AsyncStorage.setItem(PUSH_TOKEN_KEY, token);
  } catch {
    // Do not knowingly leave a newly registered device without an opt-out handle.
    await AsyncStorage.removeItem(PUSH_TOKEN_OWNER_KEY).catch(() => {});
    await AsyncStorage.removeItem(PUSH_TOKEN_KEY).catch(() => {});
    await unregisterPushDevice({ token }).catch(() => {});
    throw new Error(tx('تعذر حفظ إعداد الإشعارات على هذا الهاتف. أعد المحاولة بعد التحقق من مساحة التخزين والاتصال.'));
  }
  return token;
}
