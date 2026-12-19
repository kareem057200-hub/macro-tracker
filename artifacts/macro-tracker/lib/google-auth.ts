import * as AuthSession from 'expo-auth-session';
import {
  googleAuthDiagnosticMessage,
  googleAuthResultDiagnostic,
} from '@/lib/auth-errors';
// Dependency-free bridge (keeps this module runnable in node tests); lib/i18n.tsx installs the translator.
const tx = (source: string, ...values: unknown[]): string => {
  const t = (globalThis as { __macrosTx?: (s: string, ...v: unknown[]) => string }).__macrosTx;
  return t ? t(source, ...values) : source.replace(/\{(\d+)\}/g, (m, i) => (Number(i) < values.length ? String(values[Number(i)]) : m));
};

export function googleRedirectUri() {
  // Use one scheme-only callback for both flows. Production Clerk must allow
  // the app scheme; route-specific paths create distinct redirect resources.
  return AuthSession.makeRedirectUri({ scheme: 'macro-tracker' });
}

type GoogleResult = {
  authSessionResult?: { type: string } | null;
  signIn?: { status: string | null };
  signUp?: { status: string | null; missingFields: string[]; unverifiedFields: string[] };
};

export function googleAuthFeedback(result: GoogleResult): string {
  const diagnostic = googleAuthResultDiagnostic(result);
  const message = googleAuthDiagnosticMessage(diagnostic.stage, diagnostic.code);
  if (result.signIn?.status === 'needs_second_factor' || result.signIn?.status === 'needs_client_trust') {
    return `${message} ${tx('استخدم تسجيل الدخول بالبريد لإكمال التحقق.')}`;
  }
  if (result.signUp?.status === 'missing_requirements') {
    return `${message} ${tx('يمكنك إكمال التسجيل بالبريد الإلكتروني.')}`;
  }
  return message;
}
