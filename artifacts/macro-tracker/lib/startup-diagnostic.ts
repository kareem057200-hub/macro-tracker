/** Never expose raw exception text, stack traces, URLs or account data. */
export function startupDiagnostic(error: Error): string {
  const message = String(error?.message ?? '');
  let code = 'STARTUP_UNKNOWN';
  let hint = 'خطأ غير مصنّف أثناء بدء التطبيق.';
  if (/publishable.?key/i.test(message)) {
    code = 'AUTH_PUBLIC_KEY';
    hint = 'تعذّر قبول مفتاح تسجيل الدخول المضمّن في البناء.';
  } else if (/ClerkProvider|useAuth|useUser|clerk/i.test(message)) {
    code = 'AUTH_PROVIDER';
    hint = 'تعذّر تهيئة مكوّن تسجيل الدخول.';
  } else if (/QueryClient|QueryClientProvider/i.test(message)) {
    code = 'QUERY_PROVIDER';
    hint = 'تعذّر الوصول إلى مكوّن إدارة طلبات البيانات.';
  } else if (/safe.?area/i.test(message)) {
    code = 'SAFE_AREA';
    hint = 'تعذّر تهيئة مساحة عرض الشاشة.';
  } else if (/TurboModule|NativeModule|native module|requireNativeComponent/i.test(message)) {
    code = 'NATIVE_MODULE';
    hint = 'مكوّن أصلي غير متاح في هذه النسخة.';
  } else if (/reanimated|worklets/i.test(message)) {
    code = 'ANIMATION_RUNTIME';
    hint = 'تعذّر تهيئة مكوّن الحركة.';
  } else if (/Purchases|RevenueCat/i.test(message)) {
    code = 'SUBSCRIPTION_INIT';
    hint = 'تعذّر تهيئة الاشتراكات.';
  } else if (/network|fetch|connection/i.test(message)) {
    code = 'STARTUP_NETWORK';
    hint = 'تعذّر الاتصال أثناء بدء التطبيق.';
  }
  // A fingerprint distinguishes unknown failures without displaying their contents.
  let hash = 2166136261;
  for (let i = 0; i < message.length; i++) {
    hash = Math.imul(hash ^ message.charCodeAt(i), 16777619);
  }
  return `DIAG-1\n${code}\n${(hash >>> 0).toString(16).padStart(8, '0')}\n\n${hint}`;
}
