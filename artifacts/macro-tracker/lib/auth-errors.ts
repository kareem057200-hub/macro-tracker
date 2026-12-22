// Dependency-free bridge (keeps this module runnable in node tests); lib/i18n.tsx installs the translator.
const tx = (source: string, ...values: unknown[]): string => {
  const t = (globalThis as { __macrosTx?: (s: string, ...v: unknown[]) => string }).__macrosTx;
  return t ? t(source, ...values) : source.replace(/\{(\d+)\}/g, (m, i) => (Number(i) < values.length ? String(values[Number(i)]) : m));
};
type ErrorLike = {
  code?: string;
  message?: string;
  longMessage?: string;
  errors?: { code?: string }[];
  status?: number;
  statusCode?: number;
  response?: { status?: number };
  name?: string;
};

export type GoogleAuthFailureStage = 'oauth_flow' | 'session_activation' | 'account_requirements';

export function authErrorCode(error: unknown): string {
  if (!error || typeof error !== 'object') return '';
  const e = error as ErrorLike;
  return e.errors?.[0]?.code || e.code || '';
}

/** Returns only a stable, non-sensitive Clerk code or HTTP status for support diagnostics. */
export function googleAuthDiagnosticCode(error: unknown): string {
  if (!error || typeof error !== 'object') return 'unknown';
  const e = error as ErrorLike;
  const rawCode = e.errors?.[0]?.code || e.code;
  if (typeof rawCode === 'string') {
    const normalized = rawCode.trim().toLowerCase();
    if (/^[a-z0-9][a-z0-9_-]{0,63}$/.test(normalized)) return normalized;
  }
  const status = [e.status, e.statusCode, e.response?.status]
    .find((value) => typeof value === 'number' && Number.isInteger(value) && value >= 100 && value <= 599);
  if (typeof status === 'number') return `http_${status}`;
  if (e.name === 'TypeError') return 'network_error';
  return 'unknown';
}

type GoogleAuthResultLike = {
  authSessionResult?: { type: string } | null;
  signIn?: { status: string | null };
  signUp?: { status: string | null };
};

export function googleAuthResultDiagnostic(result: GoogleAuthResultLike): {
  stage: GoogleAuthFailureStage;
  code: string;
} {
  const browserResult = result.authSessionResult?.type;
  if (browserResult === 'cancel' || browserResult === 'dismiss') {
    return { stage: 'oauth_flow', code: 'browser_cancelled' };
  }
  if (result.signIn?.status === 'needs_second_factor' || result.signIn?.status === 'needs_client_trust') {
    return { stage: 'account_requirements', code: result.signIn.status };
  }
  if (result.signUp?.status === 'missing_requirements') {
    return { stage: 'account_requirements', code: 'missing_requirements' };
  }
  if (!result.authSessionResult) {
    return { stage: 'oauth_flow', code: 'not_started' };
  }
  return { stage: 'oauth_flow', code: 'unknown' };
}

function googleAuthStageLabel(stage: GoogleAuthFailureStage) {
  switch (stage) {
    case 'oauth_flow':
      return tx('بدء تدفق Google أو معالجة العودة إلى التطبيق');
    case 'session_activation':
      return tx('تفعيل جلسة الدخول بعد العودة من Google');
    case 'account_requirements':
      return tx('إكمال متطلبات حساب Google');
  }
}

function googleAuthReasonLabel(code: string) {
  if (code === 'resource_missmatch' || code === 'resource_mismatch' || code === 'redirect_url_mismatch') {
    return tx('رابط العودة من Google غير مطابق لإعدادات التطبيق في الإنتاج.');
  }
  if (code === 'network_error') {
    return tx('تعذر الوصول إلى خدمة المصادقة. تحقق من الاتصال أو مسار الخدمة.');
  }
  if (/^http_4\d\d$/.test(code)) {
    return tx('رفضت خدمة المصادقة الطلب (HTTP {0}).', code.slice(5));
  }
  if (/^http_5\d\d$/.test(code)) {
    return tx('حدث خطأ في خدمة المصادقة (HTTP {0}).', code.slice(5));
  }
  if (code === 'oauth_provider_not_enabled') {
    return tx('مزود Google غير مفعّل لهذا التطبيق.');
  }
  if (code === 'browser_cancelled') {
    return tx('أُغلقت نافذة Google قبل اكتمال العودة إلى التطبيق.');
  }
  if (code === 'needs_second_factor' || code === 'needs_client_trust') {
    return tx('الحساب يحتاج إلى خطوة تحقق إضافية.');
  }
  if (code === 'missing_requirements') {
    return tx('الحساب يحتاج إلى بيانات أو تحقق إضافي.');
  }
  if (code === 'not_started') {
    return tx('لم تبدأ جلسة المتصفح.');
  }
  return tx('لم يحدد التطبيق سببًا أدق من رمز التشخيص.');
}

/** Human-readable, stage-aware diagnostics that never expose raw SDK errors. */
export function googleAuthDiagnosticMessage(
  stage: GoogleAuthFailureStage,
  code: string,
  showDiagnostic = true,
) {
  if (!showDiagnostic) {
    if (code === 'browser_cancelled') {
      return tx('تم إلغاء تسجيل الدخول عبر Google. يمكنك المحاولة مرة أخرى أو استخدام البريد الإلكتروني.');
    }
    if (code === 'network_error') {
      return tx('تعذّر الاتصال بخدمة المصادقة. تحقق من الإنترنت وحاول مجددًا.');
    }
    if (code === 'resource_missmatch' || code === 'resource_mismatch' || code === 'redirect_url_mismatch') {
      return tx('تسجيل الدخول عبر Google غير متاح مؤقتًا بسبب إعدادات الربط. يمكنك الدخول بالبريد الإلكتروني أو التجربة بدون حساب.');
    }
    return tx('تعذّر تسجيل الدخول عبر Google حاليًا. حاول مرة أخرى أو استخدم البريد الإلكتروني.');
  }

  return tx(
    'تعذر إكمال Google في مرحلة {0}. السبب: {1} رمز التشخيص: {2}. أرسل الرمز لنا.',
    googleAuthStageLabel(stage),
    googleAuthReasonLabel(code),
    code,
  );
}

/** Arabic messages for the password recovery flow. Never surfaces raw English errors. */
export function passwordResetErrorMessage(error: unknown): string {
  const code = authErrorCode(error);
  const e = (error && typeof error === 'object' ? error : {}) as ErrorLike;
  const text = `${e.message ?? ''} ${e.longMessage ?? ''}`.toLowerCase();
  switch (code) {
    case 'form_identifier_not_found':
      return tx('لا يوجد حساب بهذا البريد. تحقق من الكتابة أو أنشئ حسابًا.');
    case 'form_param_format_invalid':
    case 'form_param_nil':
      return tx('اكتب بريدًا إلكترونيًا صحيحًا.');
    case 'form_code_incorrect':
      return tx('الرمز غير صحيح. تحقق منه وحاول مجددًا.');
    case 'verification_expired':
      return tx('انتهت صلاحية الرمز. اطلب رمزًا جديدًا.');
    case 'verification_failed':
    case 'too_many_attempts':
      return tx('تجاوزت عدد المحاولات لهذا الرمز. اطلب رمزًا جديدًا.');
    case 'too_many_requests':
      return tx('محاولات كثيرة خلال وقت قصير. انتظر قليلًا ثم حاول مجددًا.');
    case 'form_password_pwned':
      return tx('كلمة المرور هذه ظهرت في تسريبات سابقة. اختر كلمة مختلفة.');
    case 'form_password_length_too_short':
      return tx('كلمة المرور قصيرة. استخدم 8 أحرف على الأقل.');
    case 'form_password_not_strong_enough':
    case 'form_password_size_in_bytes_exceeded':
      return tx('كلمة المرور غير مقبولة. اختر كلمة أقوى.');
    case 'strategy_for_user_invalid':
    case 'form_identifier_exists':
      return tx('هذا الحساب لا يستخدم كلمة مرور. سجّل الدخول عبر Google.');
    case 'network_error':
      return tx('تعذر الاتصال. تحقق من الإنترنت ثم حاول مجددًا.');
    default:
      break;
  }
  if (text.includes('network') || text.includes('failed to fetch') || e.name === 'TypeError') {
    return tx('تعذر الاتصال. تحقق من الإنترنت ثم حاول مجددًا.');
  }
  if (text.includes('expired')) return tx('انتهت صلاحية الرمز. اطلب رمزًا جديدًا.');
  return tx('تعذر إكمال الطلب الآن. حاول مرة أخرى.');
}

/** Localized sign-in, sign-up and verification errors; never returns Clerk's raw message. */
export function authRequestErrorMessage(error: unknown): string {
  switch (authErrorCode(error)) {
    case 'form_identifier_exists':
      return tx('هذا البريد مسجل بالفعل. سجّل الدخول بدلًا من إنشاء حساب جديد.');
    case 'form_password_incorrect':
    case 'form_identifier_not_found':
      return tx('البريد أو كلمة المرور غير صحيحة.');
    case 'form_param_format_invalid':
    case 'form_param_nil':
      return tx('اكتب بريدًا إلكترونيًا صحيحًا.');
    case 'form_code_incorrect':
      return tx('الرمز غير صحيح. تحقق منه وحاول مجددًا.');
    case 'verification_expired':
      return tx('انتهت صلاحية الرمز. اطلب رمزًا جديدًا.');
    default:
      return passwordResetErrorMessage(error);
  }
}
