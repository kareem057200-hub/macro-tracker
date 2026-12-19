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
import { tx } from '@/lib/i18n';

export { GOOGLE_OAUTH_CALLBACK_PATH, GOOGLE_OAUTH_SCHEME };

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

export function useGoogleSSO({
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
  const [googleBusy, setGoogleBusy] = useState(false);

  const startGoogleAuth = useCallback(async () => {
    if (Platform.OS !== 'web') {
      void Haptics.selectionAsync().catch(() => undefined);
    }
    setGoogleBusy(true);
    onMessage('');
    let failureStage: GoogleAuthFailureStage = 'oauth_flow';

    try {
      const result = await startSSOFlow({
        strategy: 'oauth_google',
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
        console.info(`[Google auth] ${flowName} incomplete`, {
          stage: diagnostic.stage,
          diagnosticCode: diagnostic.code,
          browserResult: result.authSessionResult?.type ?? 'not_started',
          signInStatus: result.signIn?.status,
          signUpStatus: result.signUp?.status,
        });
        onMessage(googleAuthFeedback(result, SHOW_AUTH_DIAGNOSTICS));
      }
    } catch (error) {
      const diagnosticCode = googleAuthDiagnosticCode(error);
      console.info(`[Google auth] ${flowName} flow failed`, {
        stage: failureStage,
        diagnosticCode,
      });
      if (Platform.OS !== 'web') {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => undefined);
      }
      onMessage(googleAuthDiagnosticMessage(failureStage, diagnosticCode, SHOW_AUTH_DIAGNOSTICS));
    } finally {
      setGoogleBusy(false);
    }
  }, [flowName, incompleteTaskMessage, onMessage, router, startSSOFlow]);

  return { googleBusy, startGoogleAuth };
}
