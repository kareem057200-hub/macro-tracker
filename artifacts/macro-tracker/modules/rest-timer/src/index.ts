import { Platform } from 'react-native';
import { requireNativeModule } from 'expo-modules-core';

type RestTimerNativeModule = {
  showCountdown(endsAt: number, title: string, details: string): Promise<boolean>;
  clearCountdown(): Promise<void>;
};

function getNativeModule(): RestTimerNativeModule | null {
  if (Platform.OS !== 'android') return null;
  try {
    return requireNativeModule<RestTimerNativeModule>('MacroRestTimer');
  } catch {
    // Expo Go and web previews do not include project-local native modules.
    return null;
  }
}

export async function showAndroidRestCountdown(
  endsAt: number,
  title: string,
  details: string,
): Promise<boolean> {
  if (!Number.isSafeInteger(endsAt) || endsAt <= Date.now()) return false;
  const nativeModule = getNativeModule();
  if (!nativeModule) return false;
  try {
    return await nativeModule.showCountdown(endsAt, title, details);
  } catch {
    return false;
  }
}

export async function clearAndroidRestCountdown(): Promise<void> {
  const nativeModule = getNativeModule();
  if (!nativeModule) return;
  try {
    await nativeModule.clearCountdown();
  } catch {
    // The in-app timer and scheduled completion alert remain authoritative.
  }
}
