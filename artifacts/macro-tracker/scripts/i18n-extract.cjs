// Collects every Arabic source key used through tx()/txArray()/mealLabel defaults into lib/i18n-source-keys.json.
const ts = require('typescript'); const fs = require('fs'); const path = require('path');
const ROOT = path.resolve(__dirname, '..'); const AR = /[\u0600-\u06FF]/; const keys = new Set(['الفطور', 'الغداء', 'العشاء', 'وجبة خفيفة']);
const walk = (d, o = []) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p, o); else if (/\.tsx?$/.test(e.name)) o.push(p); } return o; };
for (const f of ['app', 'components', 'context', 'hooks', 'lib'].flatMap((d) => walk(path.join(ROOT, d)))) {
  const src = fs.readFileSync(f, 'utf8'); if (!src.includes('tx')) continue;
  const sf = ts.createSourceFile(f, src, ts.ScriptTarget.Latest, true, f.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const v = (n) => {
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression)) {
      const a = n.arguments[0];
      if (n.expression.text === 'tx' && a && ts.isStringLiteralLike(a) && AR.test(a.text)) keys.add(a.text.trim());
      if (n.expression.text === 'txArray' && a && ts.isArrayLiteralExpression(a)) a.elements.forEach((e) => ts.isStringLiteralLike(e) && keys.add(e.text.trim()));
    }
    ts.forEachChild(n, v);
  };
  v(sf);
}
fs.writeFileSync(path.join(ROOT, 'lib/i18n-source-keys.json'), JSON.stringify([...keys].sort(), null, 1));
console.log('keys', keys.size);
