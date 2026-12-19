export type AndroidStepsResult =
  | { status: 'granted'; steps: number }
  | { status: 'needsPermission' }
  | { status: 'providerMissing' }
  | { status: 'providerUpdateRequired' }
  | { status: 'unsupportedAndroidVersion' };

// Non-Android fallback. Metro selects health-connect.android.ts on Android.
export async function readAndroidSteps(): Promise<AndroidStepsResult> {
  return { status: 'providerMissing' };
}

export async function requestAndroidStepPermission(): Promise<AndroidStepsResult> {
  return { status: 'providerMissing' };
}

export async function installHealthConnect(): Promise<void> {}
