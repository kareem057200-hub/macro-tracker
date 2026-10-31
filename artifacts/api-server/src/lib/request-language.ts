import type { Request } from 'express';

export type AppLanguage = 'ar' | 'en';
export function requestLanguage(req: Pick<Request, 'get'>): AppLanguage {
  return /^en(?:[-,;]|$)/i.test(req.get('accept-language')?.trim() ?? '') ? 'en' : 'ar';
}
export function languageInstruction(req: Pick<Request, 'get'>): string {
  return requestLanguage(req) === 'en'
    ? '\nLANGUAGE OVERRIDE: Write all user-facing prose, names, explanations, warnings and questions in English, even if the input/history is Arabic. Preserve JSON keys, enum values, catalog IDs, units, quantities, source names, and user-authored names exactly. All existing safety and factual constraints still apply.'
    : '\nاكتب الشرح والأسئلة والتحذيرات الموجهة للمستخدم بالعربية، مع الحفاظ على مفاتيح JSON والمعرفات والوحدات والقيم وأسماء المستخدم كما هي.';
}
