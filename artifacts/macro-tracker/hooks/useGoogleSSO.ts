import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { useSSO } from '@clerk/expo';
import * as Haptics from 'expo-haptics';
import * as WebBrowser from 'expo-web-browser';
import { useRouter } from 'expo-router';
import {
  googleAuthDiagnosticCode,
  googleAuthDiagnosticMessage,
  googleAuthResultDiagnostic,
  type GoogleAuthFailureStage,
} from '@/lib/auth-errors';
import {
  GOOGLE_OAUTH_CALLBACK_PATH,
  GOOGLE_OAUTH_SCHEME,
  googleAuthFeedback,
  googleRedirectUri,
} from '@/lib/google-auth';
import { tx, useI18n } from '@/lib/i18n';

export { GOOGLE_OAUTH_CALLBACK_PATH, GOOGLE_OAUTH_SCHEME };

// These messages expose only a sanitized stage, stable error code, or HTTP status.
// Keep them visible in store builds so production OAuth configuration failures are actionable.
const SHOW_AUTH_DIAGNOSTICS = process.env.EXPO_PUBLIC_STARTUP_DIAGNOSTICS === 'true';

WebBrowser.maybeCompleteAuthSession();

export function useWarmUpAuthBrowser() {
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    void WebBrowser.warmUpAsync().catch(() => undefined);
    return () => {
      void WebBrowser.coolDownAsync().catch(() => undefined);
    };
  }, []);
}

export function useSocialSSO({
  flowName,
  onMessage,
  incompleteTaskMessage,
}: {
  flowName: 'sign-in' | 'sign-up';
  onMessage: (message: string) => void;
  incompleteTaskMessage: string;
}) {
  useWarmUpAuthBrowser();
  const router = useRouter();
  const { startSSOFlow } = useSSO();
  const i18n = useI18n();
  const [busyProvider, setBusyProvider] = useState<'google' | 'apple' | null>(null);

  const startProviderAuth = useCallback(async (provider: 'google' | 'apple') => {
    if (Platform.OS !== 'web') {
      void Haptics.selectionAsync().catch(() => undefined);
    }
    setBusyProvider(provider);
    onMessage('');
    let failureStage: GoogleAuthFailureStage = 'oauth_flow';
    const providerLabel = provider === 'google' ? 'Google' : 'Apple';

    try {
      const result = await startSSOFlow({
        strategy: provider === 'google' ? 'oauth_google' : 'oauth_apple',
        redirectUrl: googleRedirectUri(),
      });
      const { createdSessionId, setActive } = result;
      if (createdSessionId && setActive) {
        failureStage = 'session_activation';
        await setActive({
          session: createdSessionId,
          navigate: async ({ session }) => {
            if (session?.currentTask) {
              onMessage(tx(incompleteTaskMessage));
              return;
            }
            if (Platform.OS !== 'web') {
              void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
            }
            router.replace('/(tabs)');
          },
        });
      } else {
        const diagnostic = googleAuthResultDiagnostic(result);
        console.info(`[${providerLabel} auth] ${flowName} incomplete`, {
          stage: diagnostic.stage,
          diagnosticCode: diagnostic.code,
          browserResult: result.authSessionResult?.type ?? 'not_started',
          signInStatus: result.signIn?.status,
          signUpStatus: result.signUp?.status,
        });
        onMessage(provider === 'google'
          ? googleAuthFeedback(result, SHOW_AUTH_DIAGNOSTICS)
          : i18n.t('auth.appleIncomplete'));
      }
    } catch (error) {
      const diagnosticCode = googleAuthDiagnosticCode(error);
      console.info(`[${providerLabel} auth] ${flowName} flow failed`, {
        stage: failureStage,
        diagnosticCode,
      });
      if (Platform.OS !== 'web') {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => undefined);
      }
      onMessage(provider === 'google'
        ? googleAuthDiagnosticMessage(failureStage, diagnosticCode, SHOW_AUTH_DIAGNOSTICS)
        : i18n.t('auth.appleError'));
    } finally {
      setBusyProvider(null);
    }
  }, [flowName, i18n, incompleteTaskMessage, onMessage, router, startSSOFlow]);

  const startGoogleAuth = useCallback(() => startProviderAuth('google'), [startProviderAuth]);
  const startAppleAuth = useCallback(() => startProviderAuth('apple'), [startProviderAuth]);
  return {
    googleBusy: busyProvider === 'google',
    appleBusy: busyProvider === 'apple',
    startGoogleAuth,
    startAppleAuth,
  };
}
