type ErrorLike = {
  code?: string;
  message?: string;
  longMessage?: string;
  errors?: { code?: string }[];
  status?: number;
  name?: string;
};

export function authErrorCode(error: unknown): string {
  if (!error || typeof error !== 'object') return '';
  const e = error as ErrorLike;
  return e.errors?.[0]?.code || e.code || '';
}

/** Arabic messages for the password recovery flow. Never surfaces raw English errors. */
export function passwordResetErrorMessage(error: unknown): string {
  const code = authErrorCode(error);
  const e = (error && typeof error === 'object' ? error : {}) as ErrorLike;
  const text = `${e.message ?? ''} ${e.longMessage ?? ''}`.toLowerCase();
  switch (code) {
    case 'form_identifier_not_found':
      return 'لا يوجد حساب بهذا البريد. تحقق من الكتابة أو أنشئ حسابًا.';
    case 'form_param_format_invalid':
    case 'form_param_nil':
      return 'اكتب بريدًا إلكترونيًا صحيحًا.';
    case 'form_code_incorrect':
      return 'الرمز غير صحيح. تحقق منه وحاول مجددًا.';
    case 'verification_expired':
      return 'انتهت صلاحية الرمز. اطلب رمزًا جديدًا.';
    case 'verification_failed':
    case 'too_many_attempts':
      return 'تجاوزت عدد المحاولات لهذا الرمز. اطلب رمزًا جديدًا.';
    case 'too_many_requests':
      return 'محاولات كثيرة خلال وقت قصير. انتظر قليلًا ثم حاول مجددًا.';
    case 'form_password_pwned':
      return 'كلمة المرور هذه ظهرت في تسريبات سابقة. اختر كلمة مختلفة.';
    case 'form_password_length_too_short':
      return 'كلمة المرور قصيرة. استخدم 8 أحرف على الأقل.';
    case 'form_password_not_strong_enough':
    case 'form_password_size_in_bytes_exceeded':
      return 'كلمة المرور غير مقبولة. اختر كلمة أقوى.';
    case 'strategy_for_user_invalid':
    case 'form_identifier_exists':
      return 'هذا الحساب لا يستخدم كلمة مرور. سجّل الدخول عبر Google.';
    case 'network_error':
      return 'تعذر الاتصال. تحقق من الإنترنت ثم حاول مجددًا.';
    default:
      break;
  }
  if (text.includes('network') || text.includes('failed to fetch') || e.name === 'TypeError') {
    return 'تعذر الاتصال. تحقق من الإنترنت ثم حاول مجددًا.';
  }
  if (text.includes('expired')) return 'انتهت صلاحية الرمز. اطلب رمزًا جديدًا.';
  return 'تعذر إكمال الطلب الآن. حاول مرة أخرى.';
}
