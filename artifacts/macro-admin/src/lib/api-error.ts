export function adminErrorMessage(error: unknown, fallback: string): string {
  if (!error || typeof error !== 'object') return fallback;
  const value = error as { status?: number; data?: { error?: unknown } };
  if (value.status === 401) return 'انتهت الجلسة أو بيانات الدخول غير صحيحة. سجّل الدخول مجددًا.';
  if (value.status && value.status < 500 && typeof value.data?.error === 'string') {
    return value.data.error;
  }
  if (value.status && value.status >= 500) return 'تعذر تنفيذ الطلب في الخادم. حاول لاحقًا؛ لا يلزم تكرار الإرسال الآن.';
  return fallback;
}
