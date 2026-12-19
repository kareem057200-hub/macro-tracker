import {
  aggregateRecord,
  getGrantedPermissions,
  getSdkStatus,
  initialize,
  requestPermission,
  SdkAvailabilityStatus,
} from 'react-native-health-connect';
import { Linking, Platform } from 'react-native';
import type { AndroidStepsResult } from './health-connect';

const STEP_PERMISSION = { accessType: 'read', recordType: 'Steps' } as const;
const HEALTH_CONNECT_PACKAGE = 'com.google.android.apps.healthdata';

async function checkProvider(): Promise<AndroidStepsResult | null> {
  if (Number(Platform.Version) < 28) {
    return { status: 'unsupportedAndroidVersion' };
  }
  const status = await getSdkStatus();
  if (status === SdkAvailabilityStatus.SDK_UNAVAILABLE) {
    return { status: 'providerMissing' };
  }
  if (status === SdkAvailabilityStatus.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED) {
    return { status: 'providerUpdateRequired' };
  }
  if (!(await initialize())) return { status: 'providerMissing' };
  return null;
}

async function hasStepPermission(): Promise<boolean> {
  const permissions = await getGrantedPermissions();
  return permissions.some((permission) =>
    permission.accessType === 'read' && permission.recordType === 'Steps'
  );
}

async function readToday(): Promise<number> {
  const now = new Date();
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const total = await aggregateRecord({
    recordType: 'Steps',
    timeRangeFilter: {
      operator: 'between',
      startTime: start.toISOString(),
      endTime: now.toISOString(),
    },
  });
  return Math.max(0, Math.floor(total.COUNT_TOTAL ?? 0));
}

export async function readAndroidSteps(): Promise<AndroidStepsResult> {
  const providerIssue = await checkProvider();
  if (providerIssue) return providerIssue;
  if (!(await hasStepPermission())) return { status: 'needsPermission' };
  return { status: 'granted', steps: await readToday() };
}

export async function requestAndroidStepPermission(): Promise<AndroidStepsResult> {
  const providerIssue = await checkProvider();
  if (providerIssue) return providerIssue;
  await requestPermission([STEP_PERMISSION]);
  if (!(await hasStepPermission())) return { status: 'needsPermission' };
  return { status: 'granted', steps: await readToday() };
}

export async function installHealthConnect(): Promise<void> {
  const storeUrl = `market://details?id=${HEALTH_CONNECT_PACKAGE}`;
  try {
    await Linking.openURL(storeUrl);
  } catch {
    await Linking.openURL(`https://play.google.com/store/apps/details?id=${HEALTH_CONNECT_PACKAGE}`);
  }
}
