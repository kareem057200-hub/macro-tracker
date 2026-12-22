import Constants from 'expo-constants';
import * as IntentLauncher from 'expo-intent-launcher';
import { Linking, Platform } from 'react-native';

const REQUEST_EXACT_ALARM_ACTION = 'android.settings.REQUEST_SCHEDULE_EXACT_ALARM';

export async function openAndroidExactAlarmSettings(): Promise<void> {
  if (Platform.OS !== 'android') throw new Error('Exact alarm settings are Android-only.');
  const packageName = Constants.expoConfig?.android?.package;
  if (!packageName) throw new Error('Android application package is unavailable.');

  try {
    await IntentLauncher.startActivityAsync(REQUEST_EXACT_ALARM_ACTION, {
      data: `package:${packageName}`,
    });
  } catch {
    await Linking.openSettings();
  }
}
