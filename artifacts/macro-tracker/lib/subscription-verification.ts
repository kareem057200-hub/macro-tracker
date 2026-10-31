export type VerificationIssue = 'none' | 'test_purchase' | 'admin_adjustment' | 'pending_payment';

/** Reasons come only from the authenticated server, not SDK entitlement flags. */
export function verificationMessage(issue?: VerificationIssue): string | null {
  switch (issue) {
    case 'test_purchase':
      return 'أكد المتجر أن هذه عملية اختبار Google Play وليست دفعة إنتاجية. لا تفعّل اشتراك النسخة النهائية. لا تعاود الشراء لحلها؛ استخدم حساب متجر غير مضاف لاختبار الترخيص عند الدفع الحقيقي.';
    case 'admin_adjustment':
      return 'مدة وصول حسابك معدّلة من لوحة الإدارة وقد انتهت. شراء المتجر لا يلغي هذا التعديل تلقائيًا؛ راجع الإدارة لإعادة الحساب إلى مدة المتجر.';
    case 'pending_payment':
      return 'الدفعة ما زالت معلّقة لدى المتجر. لا تشترِ مرة أخرى؛ أكمل الدفع في Google Play ثم أعد التحقق أو استعد المشتريات.';
    default:
      return null;
  }
}
