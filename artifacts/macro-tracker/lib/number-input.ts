/**
 * Shared numeric parsing for user-typed values.
 * Accepts Western, Arabic-Indic (U+0660-0669) and Persian (U+06F0-06F9) digits,
 * the Arabic decimal separator (U+066B), a single comma or Arabic comma as decimal
 * separator, and ignores directional marks, spaces and Arabic thousands separators.
 * Returns null for anything that is not a finite, non-negative plain decimal.
 */
export function normalizeNumberText(raw: string): string {
  let out = '';
  for (const ch of String(raw ?? '')) {
    const code = ch.charCodeAt(0);
    if (code >= 0x0660 && code <= 0x0669) out += String(code - 0x0660);
    else if (code >= 0x06f0 && code <= 0x06f9) out += String(code - 0x06f0);
    else if (ch === '\u066B') out += '.';
    else if (ch === '\u066C' || ch === '\u200E' || ch === '\u200F' || ch === '\u061C' || ch === '\u00A0' || /\s/.test(ch)) continue;
    else if (ch === '\u060C' || ch === ',') out += ',';
    else out += ch;
  }
  if (out.includes(',')) {
    // A comma is only accepted as the decimal separator when it is the only separator.
    if (out.includes('.') || out.split(',').length > 2) return '';
    out = out.replace(',', '.');
  }
  return out;
}

export function parseDecimalInput(raw: string): number | null {
  const text = normalizeNumberText(raw);
  if (!/^(\d+(\.\d*)?|\.\d+)$/.test(text)) return null;
  if (text.length > 24) return null;
  const value = Number(text);
  return Number.isFinite(value) && value >= 0 ? value : null;
}

/** Parses and validates an inclusive range; null when empty, invalid or out of range. */
export function parseDecimalInRange(raw: string, min: number, max: number): number | null {
  const value = parseDecimalInput(raw);
  if (value === null || value < min || value > max) return null;
  return value;
}
