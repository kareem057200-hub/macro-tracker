import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { registerPushDevice, unregisterPushDevice } from '@workspace/api-client-react';

export const PUSH_TOKEN_KEY = 'macro-opted-in-push-token-v1';

/** OS permission and server registration are separate; only persist success. */
export async function enableDevicePush(): Promise<string> {
  if (Platform.OS === 'web' || Constants.executionEnvironment === ExecutionEnvironment.StoreClient) {
    throw new Error('فعّل الإشعارات من نسخة التطبيق المثبتة، وليس معاينة الويب أو Expo Go.');
  }
  const projectId = Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId;
  if (!projectId) throw new Error('هذه النسخة غير مرتبطة بمشروع إشعارات. حدّث إلى نسخة التطبيق المثبتة الجديدة.');
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'إشعارات ماكروز',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
    });
  }
  const current = await Notifications.getPermissionsAsync();
  if (!current.granted && !current.canAskAgain) {
    throw new Error('إذن الإشعارات مرفوض. اضغط إعدادات الهاتف لتفعيله يدويًا.');
  }
  const permission = current.granted ? current : await Notifications.requestPermissionsAsync();
  if (!permission.granted) throw new Error('لم تسمح بالإشعارات. يمكنك تفعيلها لاحقًا؛ التطبيق يعمل دونها.');
  let token: string;
  try {
    token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
    await registerPushDevice({ token, platform: Platform.OS === 'ios' ? 'ios' : 'android' });
  } catch {
    throw new Error('سُمِح بالإشعارات، لكن تعذر تسجيل الجهاز لاستقبالها. تحقق من الإنترنت ثم أعد المحاولة.');
  }
  try {
    await AsyncStorage.setItem(PUSH_TOKEN_KEY, token);
  } catch {
    // Do not knowingly leave a newly registered device without an opt-out handle.
    await unregisterPushDevice({ token }).catch(() => {});
    throw new Error('تعذر حفظ إعداد الإشعارات على هذا الهاتف. أعد المحاولة بعد التحقق من مساحة التخزين والاتصال.');
  }
  return token;
}
