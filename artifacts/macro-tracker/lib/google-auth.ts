import * as AuthSession from 'expo-auth-session';
import { Platform } from 'react-native';
import {
  googleAuthDiagnosticMessage,
  googleAuthResultDiagnostic,
} from '@/lib/auth-errors';
import { googleRedirectUriFor } from '@/lib/google-auth-redirect';
// Dependency-free bridge (keeps this module runnable in node tests); lib/i18n.tsx installs the translator.
const tx = (source: string, ...values: unknown[]): string => {
  const t = (globalThis as { __macrosTx?: (s: string, ...v: unknown[]) => string }).__macrosTx;
  return t ? t(source, ...values) : source.replace(/\{(\d+)\}/g, (m, i) => (Number(i) < values.length ? String(values[Number(i)]) : m));
};

export const GOOGLE_OAUTH_SCHEME = 'macro-tracker';
export const GOOGLE_OAUTH_CALLBACK_PATH = 'oauth-native-callback';

export function googleRedirectUri(): string {
  const fallbackUri = Platform.OS === 'web'
    ? AuthSession.makeRedirectUri()
    : AuthSession.makeRedirectUri({
        scheme: GOOGLE_OAUTH_SCHEME,
        path: GOOGLE_OAUTH_CALLBACK_PATH,
      });
  return googleRedirectUriFor(
    Platform.OS === 'web' ? 'web' : 'native',
    process.env.EXPO_PUBLIC_DOMAIN,
    fallbackUri,
  );
}

type GoogleResult = {
  authSessionResult?: { type: string } | null;
  signIn?: { status: string | null };
  signUp?: { status: string | null; missingFields: string[]; unverifiedFields: string[] };
};

export function googleAuthFeedback(result: GoogleResult, showDiagnostic = true): string {
  const diagnostic = googleAuthResultDiagnostic(result);
  const message = googleAuthDiagnosticMessage(diagnostic.stage, diagnostic.code, showDiagnostic);
  if (result.signIn?.status === 'needs_second_factor' || result.signIn?.status === 'needs_client_trust') {
    return `${message} ${tx('استخدم تسجيل الدخول بالبريد لإكمال التحقق.')}`;
  }
  if (result.signUp?.status === 'missing_requirements') {
    return `${message} ${tx('يمكنك إكمال التسجيل بالبريد الإلكتروني.')}`;
  }
  return message;
}
