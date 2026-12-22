// Generates lib/i18n-en.json from lib/i18n-source-keys.json via the Replit OpenAI proxy. Keeps existing entries.
import fs from 'node:fs';
const base = process.env.AI_INTEGRATIONS_OPENAI_BASE_URL, key = process.env.AI_INTEGRATIONS_OPENAI_API_KEY;
const keys = JSON.parse(fs.readFileSync('lib/i18n-source-keys.json', 'utf8'));
const out = fs.existsSync('lib/i18n-en.json') ? JSON.parse(fs.readFileSync('lib/i18n-en.json', 'utf8')) : {};
const todo = keys.filter((k) => k && !out[k]);
const SYS = `You translate UI strings of "Macros", a Saudi nutrition and fitness tracking mobile app, from Arabic to concise natural English.
Rules: return JSON object mapping each given Arabic string to English. Keep placeholders like {0} {1} exactly. Keep brand/product names (Google, Google Play, Apple, RevenueCat, OpenAI, Replit, Expo Go, AI, QR) unchanged.
Units: غ -> g, مل -> ml, سم -> cm, كغ -> kg, د -> min, ث -> s, سعرة -> kcal. Saudi dialect (وش etc.) -> casual English. Keep fragments as fragments; do not add surrounding spaces. No emojis.`;
async function batch(list) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const r = await fetch(`${base}/chat/completions`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
        body: JSON.stringify({ model: 'gpt-5.4-mini', response_format: { type: 'json_object' }, messages: [{ role: 'system', content: SYS }, { role: 'user', content: JSON.stringify(list) }] }) });
      const j = await r.json(); const obj = JSON.parse(j.choices[0].message.content);
      for (const k of list) {
        const v = obj[k];
        if (typeof v !== 'string' || !v.trim()) continue;
        const ph = (s) => (s.match(/\{\d+\}/g) || []).sort().join();
        if (ph(k) !== ph(v)) continue;
        out[k] = v.trim();
      }
      return;
    } catch (e) { if (attempt === 2) console.error('batch failed', e.message); }
  }
}
const size = 60; const chunks = [];
for (let i = 0; i < todo.length; i += size) chunks.push(todo.slice(i, i + size));
for (let i = 0; i < chunks.length; i += 6) await Promise.all(chunks.slice(i, i + 6).map(batch));
const sorted = Object.fromEntries(Object.keys(out).sort().map((k) => [k, out[k]]));
fs.writeFileSync('lib/i18n-en.json', JSON.stringify(sorted, null, 1) + '\n');
console.log('total', keys.length, 'translated', Object.keys(out).length, 'missing', keys.filter((k) => !out[k]).length);
