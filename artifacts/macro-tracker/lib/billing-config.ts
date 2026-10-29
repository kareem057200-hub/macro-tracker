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
