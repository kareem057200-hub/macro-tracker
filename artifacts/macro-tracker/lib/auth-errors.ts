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
