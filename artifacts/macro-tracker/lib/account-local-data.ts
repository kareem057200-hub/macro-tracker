import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import * as SecureStore from 'expo-secure-store';
import { PUSH_TOKEN_KEY, PUSH_TOKEN_OWNER_KEY } from '@/lib/device-permissions';
import { STARTUP_OFFLINE_IDENTITY_KEY } from '@/lib/startup-offline-identity';
import { FASTING_CLOCK_KEY, parseFastingClock } from '@/lib/fasting-clock';
import { WEEKLY_WEIGHT_SUGGESTION_KEY } from '@/lib/weekly-weight-suggestion';
import { cancelFastingReminder } from '@/lib/fasting-notifications';
import {
  accountProgressPhotoUris,
  isAccountOwnedStorageKey,
  startupIdentityBelongsToUser,
} from '@/lib/account-deletion-policy';

export async function clearDeletedAccountLocalData(userId: string): Promise<void> {
  if (!userId) throw new Error('Missing account owner.');

  const allKeys = await AsyncStorage.getAllKeys();
  const accountKeys = allKeys.filter((key) => isAccountOwnedStorageKey(key, userId));
  const photoKey = `macro-body-progress-photos-v1:owner:user:${userId}`;
  const photoMetadata = accountKeys.includes(photoKey) ? await AsyncStorage.getItem(photoKey) : null;
  const photoUris = accountProgressPhotoUris(photoMetadata, FileSystem.documentDirectory);

  await Promise.allSettled(
    photoUris.map((uri) => FileSystem.deleteAsync(uri, { idempotent: true })),
  );

  const pushOwner = await AsyncStorage.getItem(PUSH_TOKEN_OWNER_KEY).catch(() => null);
  if (pushOwner === userId) accountKeys.push(PUSH_TOKEN_OWNER_KEY, PUSH_TOKEN_KEY);
  const fastingClock = parseFastingClock(await AsyncStorage.getItem(FASTING_CLOCK_KEY).catch(() => null));
  await cancelFastingReminder(fastingClock?.notificationId).catch(() => {});
  await AsyncStorage.multiRemove([...new Set([...accountKeys, FASTING_CLOCK_KEY, WEEKLY_WEIGHT_SUGGESTION_KEY])]);

  const offlineIdentity = await SecureStore.getItemAsync(STARTUP_OFFLINE_IDENTITY_KEY).catch(() => null);
  if (startupIdentityBelongsToUser(offlineIdentity, userId)) {
    await SecureStore.deleteItemAsync(STARTUP_OFFLINE_IDENTITY_KEY).catch(() => {});
  }
}
