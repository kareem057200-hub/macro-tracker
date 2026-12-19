import * as AuthSession from 'expo-auth-session';
import { Platform } from 'react-native';
import {
  googleAuthDiagnosticMessage,
  googleAuthResultDiagnostic,
} from '@/lib/auth-errors';
// Dependency-free bridge (keeps this module runnable in node tests); lib/i18n.tsx installs the translator.
const tx = (source: string, ...values: unknown[]): string => {
  const t = (globalThis as { __macrosTx?: (s: string, ...v: unknown[]) => string }).__macrosTx;
  return t ? t(source, ...values) : source.replace(/\{(\d+)\}/g, (m, i) => (Number(i) < values.length ? String(values[Number(i)]) : m));
};

export const GOOGLE_OAUTH_SCHEME = 'macro-tracker';
export const GOOGLE_OAUTH_CALLBACK_PATH = 'oauth-native-callback';

export function googleRedirectUri() {
  if (Platform.OS === 'web') {
    const domain = process.env.EXPO_PUBLIC_DOMAIN?.trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '');
    if (domain) return `https://${domain}/api/auth/oauth-callback`;
    return AuthSession.makeRedirectUri();
  }

  // Keep this exact scheme/path in the Production Clerk mobile SSO allowlist.
  return AuthSession.makeRedirectUri({
    scheme: GOOGLE_OAUTH_SCHEME,
    path: GOOGLE_OAUTH_CALLBACK_PATH,
  });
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
