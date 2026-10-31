// Counts Arabic string/JSX literals still hardcoded per UI file (excludes data files owned elsewhere).
import fs from 'node:fs'; import path from 'node:path';
const roots = ['app', 'components', 'context', 'hooks', 'lib'];
const skip = /exercise-(library|catalog|media)|i18n-dictionary|guide-content|exercise-en-source|foods\.ts|recipes\.ts/;
const ar = /[\u0600-\u06FF]/; const rows = []; let total = 0;
for (const r of roots) for (const f of fs.readdirSync(r, { recursive: true })) {
  const p = path.join(r, String(f)); if (!/\.(tsx?|ts)$/.test(p) || skip.test(p)) continue;
  const n = fs.readFileSync(p, 'utf8').split('\n').filter((l) => ar.test(l) && !/^\s*\/\//.test(l)).length;
  if (n) { rows.push([n, p]); total += n; }
}
rows.sort((a, b) => b[0] - a[0]); for (const [n, p] of rows) console.log(String(n).padStart(5), p);
console.log('TOTAL lines with hardcoded Arabic:', total, 'files:', rows.length);
