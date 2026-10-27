import fs from 'node:fs';

const input = 'reports/macro-audit-2026-10-27.md';
const escape = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const inline = (s) => escape(s).replace(/`([^`]+)`/g, '<code dir="ltr">$1</code>').replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
let table = false;
const output = [];
for (const line of fs.readFileSync(input, 'utf8').split('\n')) {
  if (line.startsWith('|')) {
    if (/^\|[\s:|-]+\|$/.test(line)) continue;
    const tag = table ? 'td' : 'th';
    if (!table) { output.push('<div class="table-wrap"><table>'); table = true; }
    output.push(`<tr>${line.split('|').slice(1, -1).map((cell) => `<${tag}>${inline(cell.trim())}</${tag}>`).join('')}</tr>`);
    continue;
  }
  if (table) { output.push('</table></div>'); table = false; }
  const heading = line.match(/^(#{1,3}) (.*)/);
  if (heading) output.push(`<h${heading[1].length}>${inline(heading[2])}</h${heading[1].length}>`);
  else if (line.trim()) output.push(`<p>${inline(line)}</p>`);
}
if (table) output.push('</table></div>');
fs.writeFileSync('reports/macro-audit-2026-10-27.html', `<!doctype html>
<html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>تقرير فحص ماكروز — 27 أكتوبر 2026</title><style>
body{font:16px/1.9 system-ui,Arial,sans-serif;color:#24332b;background:#f7f7f2;margin:0}
main{max-width:1120px;margin:auto;padding:36px 24px;background:white}
h1{color:#1e6248;font-size:32px}h2{border-bottom:2px solid #dce8df;margin-top:42px;padding-bottom:8px}h3{margin-top:28px;color:#80501d}
p{overflow-wrap:anywhere}code{font-size:13px;background:#f0f3f0;padding:2px 4px;unicode-bidi:isolate;display:inline-block;max-width:100%;overflow-wrap:anywhere}
.table-wrap{overflow:auto}table{border-collapse:collapse;width:100%;font-size:14px}th,td{border:1px solid #dce2dc;padding:12px;text-align:right;vertical-align:top}th{background:#eaf2ec}tr:nth-child(even){background:#fafbf9}
@media print{body{background:white}main{padding:0}h2,h3{break-after:avoid}tr{break-inside:avoid}code{font-size:11px}}
</style><main>${output.join('\n')}</main></html>`);
console.log('Rendered self-contained Arabic audit report.');
