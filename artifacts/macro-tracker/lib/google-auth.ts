import * as AuthSession from 'expo-auth-session';
// Dependency-free bridge (keeps this module runnable in node tests); lib/i18n.tsx installs the translator.
const tx = (source: string, ...values: unknown[]): string => {
  const t = (globalThis as { __macrosTx?: (s: string, ...v: unknown[]) => string }).__macrosTx;
  return t ? t(source, ...values) : source.replace(/\{(\d+)\}/g, (m, i) => (Number(i) < values.length ? String(values[Number(i)]) : m));
};

export function googleRedirectUri(screen: 'sign-in' | 'sign-up') {
  // A route gives Expo Go its /--/ separator. OAuth parameters must not be
  // attached to the experience/manifest URL itself.
  return AuthSession.makeRedirectUri({ scheme: 'macro-tracker', path: screen });
}

type GoogleResult = {
  authSessionResult?: { type: string } | null;
  signIn?: { status: string | null };
  signUp?: { status: string | null; missingFields: string[]; unverifiedFields: string[] };
};

export function googleAuthFeedback(result: GoogleResult): string {
  const browserResult = result.authSessionResult?.type;
  if (browserResult === 'cancel' || browserResult === 'dismiss') {
    return tx('أُغلقت نافذة Google قبل اكتمال الدخول. حاول مجددًا وانتظر حتى تعود إلى التطبيق تلقائيًا.');
  }
  if (result.signIn?.status === 'needs_second_factor' || result.signIn?.status === 'needs_client_trust') {
    return tx('حسابك يحتاج تحققًا إضافيًا. استخدم تسجيل الدخول بالبريد لإكمال التحقق.');
  }
  if (result.signUp?.status === 'missing_requirements') {
    return tx('لم يكتمل إنشاء الحساب لأن هناك بيانات أو تحققًا إضافيًا مطلوبًا. يمكنك إكمال التسجيل بالبريد الإلكتروني.');
  }
  if (!result.authSessionResult) {
    return tx('خدمة تسجيل الدخول لم تجهز بعد. انتظر قليلًا ثم حاول مجددًا.');
  }
  return tx('تعذر إكمال العودة من Google. أعد فتح التطبيق من رمز QR الحالي ثم حاول مجددًا، أو سجّل بالبريد الإلكتروني.');
}
