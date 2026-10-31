// Dependency-free bridge (keeps this module runnable in node tests); lib/i18n.tsx installs the translator.
const tx = (source: string, ...values: unknown[]): string => {
  const t = (globalThis as { __macrosTx?: (s: string, ...v: unknown[]) => string }).__macrosTx;
  return t ? t(source, ...values) : source.replace(/\{(\d+)\}/g, (m, i) => (Number(i) < values.length ? String(values[Number(i)]) : m));
};
export type VerificationIssue = 'none' | 'test_purchase' | 'admin_adjustment' | 'pending_payment';

/** Reasons come only from the authenticated server, not SDK entitlement flags. */
export function verificationMessage(issue?: VerificationIssue): string | null {
  switch (issue) {
    case 'test_purchase':
      return tx('أكد المتجر أن هذه عملية اختبار Google Play وليست دفعة إنتاجية. لا تفعّل اشتراك النسخة النهائية. لا تعاود الشراء لحلها؛ استخدم حساب متجر غير مضاف لاختبار الترخيص عند الدفع الحقيقي.');
    case 'admin_adjustment':
      return tx('مدة وصول حسابك معدّلة من لوحة الإدارة وقد انتهت. شراء المتجر لا يلغي هذا التعديل تلقائيًا؛ راجع الإدارة لإعادة الحساب إلى مدة المتجر.');
    case 'pending_payment':
      return tx('الدفعة ما زالت معلّقة لدى المتجر. لا تشترِ مرة أخرى؛ أكمل الدفع في Google Play ثم أعد التحقق أو استعد المشتريات.');
    default:
      return null;
  }
}
