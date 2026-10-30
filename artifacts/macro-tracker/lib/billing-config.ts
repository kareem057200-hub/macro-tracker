export function billingTestNotice(clientMode: 'test' | 'live', playSandboxTesting: boolean): string {
  if (clientMode === 'live') {
    return playSandboxTesting
      ? 'اختبار داخلي عبر Google Play: استخدم حسابًا مُضافًا إلى اختبار الترخيص؛ عندها لا يُفترض خصم مبلغ حقيقي.'
      : 'خادم الاشتراك في وضع الاختبار، بينما التطبيق مُعد للدفع الحقيقي. أوقفنا الشراء حتى تتطابق الإعدادات.';
  }
  return 'وضع تجريبي: المشتريات تتم عبر متجر الاختبار ولا يتم خصم أي مبلغ حقيقي.';
}

export function purchaseReadinessError(
  mode: 'test' | 'live',
  server: { kind: string; status?: { configured: boolean; mode: 'test' | 'live' } },
  options: { platform?: string; allowPlaySandboxTesting?: boolean } = {},
): string | null {
  if (server.kind !== 'ok' || !server.status?.configured) {
    return 'تعذر التأكد من جاهزية خدمة الاشتراكات. لم تبدأ عملية الدفع؛ حاول لاحقًا.';
  }
  const isPlaySandboxTest =
    options.platform === 'android' &&
    options.allowPlaySandboxTesting === true &&
    mode === 'live' &&
    server.status.mode === 'test';
  if (server.status.mode !== mode && !isPlaySandboxTest) {
    return 'إعداد الدفع في التطبيق لا يطابق الخادم. لم تبدأ عملية الدفع؛ تواصل مع الدعم.';
  }
  return null;
}

export function billingConfig(input: {
  mode: string | undefined;
  platform: string;
  development: boolean;
  testKey?: string;
  androidKey?: string;
  iosKey?: string;
}) {
  const mode = input.mode === 'live' ? 'live' : 'test';
  const key = (mode === 'test' ? input.testKey
    : input.platform === 'android' ? input.androidKey
    : input.platform === 'ios' ? input.iosKey : '')?.trim() ?? '';
  if (mode === 'test' && input.platform !== 'web' && !input.development) {
    return { key: '', error: 'متجر الاختبار غير مدعوم في نسخة المتجر. يلزم مفتاح Google Play أو Apple المناسب.' };
  }
  const prefix = mode === 'test' ? 'test_' : input.platform === 'android' ? 'goog_' : 'appl_';
  if (!key || !key.startsWith(prefix)) {
    return { key: '', error: 'مفتاح الدفع لهذه المنصة غير مُعدّ بشكل صحيح في هذا الإصدار.' };
  }
  return { key, error: null };
}
