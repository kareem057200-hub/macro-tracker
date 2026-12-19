// Dependency-free bridge (keeps this module runnable in node tests); lib/i18n.tsx installs the translator.
const tx = (source: string, ...values: unknown[]): string => {
  const t = (globalThis as { __macrosTx?: (s: string, ...v: unknown[]) => string }).__macrosTx;
  return t ? t(source, ...values) : source.replace(/\{(\d+)\}/g, (m, i) => (Number(i) < values.length ? String(values[Number(i)]) : m));
};
export type Per100 = { calories: number; protein: number; carbs: number; fat: number };

/** Amount to prefill from a meal estimate. Never parses free text; only trusts the server portion. */
export function portionAmountFrom(result: { portionGrams?: number | null }): string {
  const grams = result.portionGrams;
  if (typeof grams !== 'number' || !Number.isFinite(grams) || grams <= 0 || grams > 10000) return '';
  return String(Math.round(grams * 10) / 10);
}

/** Per-100 values scaled exactly once by the eaten mass. */
export function scalePer100(per100: Per100, grams: number): Per100 {
  const f = Number.isFinite(grams) && grams > 0 ? grams / 100 : 0;
  return {
    calories: per100.calories * f,
    protein: per100.protein * f,
    carbs: per100.carbs * f,
    fat: per100.fat * f,
  };
}

export type QuickProblem = { message: string; action?: 'subscribe' | 'signin' };

export function statusOf(error: unknown): number | undefined {
  if (error && typeof error === 'object' && 'status' in error) {
    const s = (error as { status?: unknown }).status;
    return typeof s === 'number' ? s : undefined;
  }
  return undefined;
}

export function describeQuickError(error: unknown, fallback: string): QuickProblem {
  const status = statusOf(error);
  if (status === 401) return { message: tx('انتهت جلستك. سجّل الدخول لاستخدام التحليل الذكي.'), action: 'signin' };
  if (status === 402) return { message: tx('التحليل بالصورة والصوت والتقدير الذكي متاح للمشتركين. المراجع الغذائية الثابتة تبقى مجانية.'), action: 'subscribe' };
  if (status === 403) return { message: tx('لا تملك صلاحية استخدام هذه الميزة. سجّل الدخول وتحقق من باقتك.') };
  if (status === 429) return { message: tx('هناك طلب آخر قيد المعالجة على حسابك. انتظر قليلًا ثم أعد المحاولة.') };
  if (status === 413) return { message: tx('الملف كبير جدًا. اختر صورة أصغر أو سجّل مقطعًا أقصر.') };
  if (status === 503) return { message: tx('خدمة التحليل مشغولة مؤقتًا. جرّب مرة أخرى بعد قليل.') };
  if (error && typeof error === 'object' && 'data' in error) {
    const data = (error as { data?: { error?: unknown } }).data;
    if (typeof data?.error === 'string' && data.error.trim()) return { message: data.error };
  }
  const message = error instanceof Error ? error.message : String(error ?? '');
  if (/network|offline|timed? ?out|unreachable|internet|connection|failed to fetch|network request failed/i.test(message)) {
    return { message: tx('يبدو أن الاتصال ضعيف حاليًا. تحقق من الإنترنت وحاول مرة أخرى.') };
  }
  return { message: fallback };
}
