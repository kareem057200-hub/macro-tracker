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
