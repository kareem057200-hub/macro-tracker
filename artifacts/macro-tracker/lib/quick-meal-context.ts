export type QuickMealContext = {
  preparation?: 'grilled' | 'fried' | 'boiled' | 'baked';
  additions?: 'oil' | 'sauce' | 'none';
  portion?: 'small' | 'medium' | 'large' | 'half_plate';
};

const contextLabels = {
  preparation: {
    grilled: 'مشوي',
    fried: 'مقلي',
    boiled: 'مسلوق',
    baked: 'بالفرن',
  },
  additions: {
    oil: 'أُضيف زيت',
    sauce: 'أُضيف صوص',
    none: 'بدون زيت أو صوص مضاف',
  },
  portion: {
    small: 'حصة صغيرة',
    medium: 'حصة وسط',
    large: 'حصة كبيرة',
    half_plate: 'نصف الصحن',
  },
} as const;

export function buildQuickMealDetails(note: string, context: QuickMealContext) {
  const lines = [
    note.trim(),
    context.preparation ? `طريقة التحضير التي اختارها المستخدم: ${contextLabels.preparation[context.preparation]}.` : '',
    context.additions ? `الإضافات التي اختارها المستخدم: ${contextLabels.additions[context.additions]}.` : '',
    context.portion ? `حجم الحصة الذي اختاره المستخدم: ${contextLabels.portion[context.portion]}.` : '',
  ].filter(Boolean);
  return lines.join('\n');
}
