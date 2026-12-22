/** Keep data/validation utilities independent of React Native while translating
 * their authored messages when the app's language provider has initialized. */
export function displayTranslation(source: string, ...values: unknown[]): string {
  const translator = (globalThis as { __macrosTx?: (text: string, ...items: unknown[]) => string }).__macrosTx;
  if (typeof translator === 'function') return translator(source, ...values);
  let text = source;
  if (values.length) text = text.replace(/\{(\d+)\}/g, (match, index) =>
    Number(index) < values.length ? String(values[Number(index)] ?? '') : match);
  return text;
}

export function localizedArray<T extends string>(items: T[]): T[] {
  return new Proxy(items, {
    get(target, prop, receiver) {
      if (typeof prop === 'string' && /^\d+$/.test(prop)) return displayTranslation(target[Number(prop)]);
      return Reflect.get(target, prop, receiver);
    },
  });
}

export function displayLocale(): 'ar-SA' | 'en-GB' {
  const language = (globalThis as { __macrosLocale?: string }).__macrosLocale;
  return language === 'en' ? 'en-GB' : 'ar-SA';
}
