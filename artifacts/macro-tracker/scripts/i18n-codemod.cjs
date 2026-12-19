/* Wraps AUTHORED Arabic literals in tx() at safe boundaries. Never touches identifiers,
 * comparisons, storage keys, types, regex/search arguments or object keys.
 * Usage: node scripts/i18n-codemod.cjs [--write] [--report]           */
const ts = require('typescript');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const WRITE = process.argv.includes('--write');
const AR = /[\u0600-\u06FF]/;
const SKIP_FILE = /exercise-(library|catalog|media)|i18n|guide-content|exercise-en-source|exercise-i18n|lib\/foods\.ts|lib\/recipes\.ts|app-updates|AppChrome|scripts\//;
const SKIP_CALLEE = new Set(['includes', 'startsWith', 'endsWith', 'indexOf', 'match', 'replace', 'replaceAll', 'split', 'test', 'RegExp', 'getItem', 'setItem', 'removeItem', 'tx', 'translate', 'localeCompare', 'has', 'get', 'set', 'delete', 'normalizeExerciseSearch', 'require']);
const DISPLAY_KEYS = new Set(['label', 'title', 'body', 'kicker', 'detail', 'hint', 'badge', 'subtitle', 'description', 'text', 'message', 'name', 'tip', 'caption', 'short', 'cta', 'note', 'help', 'placeholder', 'summary', 'heading', 'how', 'why']);
const IDENTITY_NAMES = /^(DEFAULT_MEALS|MEAL_NAMES|MEALS|WEEKDAY_NAMES|STORAGE|.*_KEY)$/;

function walkFiles(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walkFiles(p, out);
    else if (/\.tsx?$/.test(e.name)) out.push(p);
  }
  return out;
}

const files = ['app', 'components', 'context', 'hooks', 'lib']
  .flatMap((d) => walkFiles(path.join(ROOT, d)))
  .filter((f) => !SKIP_FILE.test(path.relative(ROOT, f)));

const keys = new Set();
const remaining = [];
let wrapped = 0;

function jsxClean(raw) {
  if (!raw.includes('\n')) return raw;
  const lines = raw.split(/\r?\n/);
  const parts = lines.map((l, i) => {
    let s = l.replace(/\t/g, ' ');
    if (i !== 0) s = s.replace(/^\s+/, '');
    if (i !== lines.length - 1) s = s.replace(/\s+$/, '');
    return s;
  }).filter((s) => s.length);
  return parts.join(' ');
}
const q = (s) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n')}'`;

function enclosingFn(node) {
  for (let p = node.parent; p; p = p.parent) if (ts.isFunctionLike(p)) return p;
  return null;
}
function fnName(fn) {
  if (fn.name && ts.isIdentifier(fn.name)) return fn.name.text;
  if (fn.parent && ts.isVariableDeclaration(fn.parent) && ts.isIdentifier(fn.parent.name)) return fn.parent.name.text;
  return '';
}

function blocked(node) {
  const p = node.parent;
  if (!p) return 'orphan';
  if (ts.isLiteralTypeNode(p) || ts.isImportDeclaration(p) || ts.isExportDeclaration(p)) return 'type/import';
  if ((ts.isPropertyAssignment(p) || ts.isPropertySignature(p) || ts.isEnumMember(p) || ts.isMethodDeclaration(p)) && p.name === node) return 'key';
  if (ts.isElementAccessExpression(p) && p.argumentExpression === node) return 'index';
  if (ts.isCaseClause(p)) return 'case';
  if (ts.isBinaryExpression(p) && [ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken, ts.SyntaxKind.EqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsToken].includes(p.operatorToken.kind)) return 'compare';
  if ((ts.isCallExpression(p) || ts.isNewExpression(p)) && p.expression !== node) {
    const c = p.expression; const n = ts.isPropertyAccessExpression(c) ? c.name.text : ts.isIdentifier(c) ? c.text : '';
    if (SKIP_CALLEE.has(n)) return 'call:' + n;
  }
  if (ts.isJsxAttribute(p) && ['testID', 'nativeID', 'key', 'name', 'href'].includes(p.name.getText())) return 'attr';
  for (let a = p; a; a = a.parent) {
    if (ts.isVariableDeclaration(a) && ts.isIdentifier(a.name) && IDENTITY_NAMES.test(a.name.text)) return 'identity-const';
    if (ts.isAsExpression(a) && a.type.getText() === 'const' && !enclosingFn(a)) return 'as-const';
    if (ts.isTypeNode(a)) return 'type';
    if (ts.isFunctionLike(a)) break;
  }
  return null;
}

for (const file of files) {
  const src = fs.readFileSync(file, 'utf8');
  if (!AR.test(src)) continue;
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const edits = []; // {start,end,text}
  const rel = path.relative(ROOT, file);
  const memoNeedsLang = new Set();
  const arrays = new Set();
  const componentFns = new Set();

  const record = (node, why) => {
    const { line } = sf.getLineAndCharacterOfPosition(node.getStart(sf));
    remaining.push(`${rel}:${line + 1} [${why}] ${node.getText(sf).replace(/\s+/g, ' ').slice(0, 110)}`);
  };

  function markScope(node) {
    for (let p = node.parent; p; p = p.parent) {
      if (ts.isCallExpression(p) && ts.isIdentifier(p.expression) && p.expression.text === 'useMemo') memoNeedsLang.add(p);
    }
  }

  function exprText(node) {
    // Source text of an expression with nested edits applied.
    const start = node.getStart(sf), end = node.getEnd();
    let out = ''; let pos = start;
    for (const e of edits.filter((e) => e.start >= start && e.end <= end).sort((a, b) => a.start - b.start)) {
      if (e.start < pos) continue;
      out += src.slice(pos, e.start) + e.text; pos = e.end;
    }
    return out + src.slice(pos, end);
  }

  function visit(node) {
    ts.forEachChild(node, visit); // children first so templates can include nested edits
    const fn = enclosingFn(node);
    if (ts.isJsxText(node) && AR.test(node.text)) {
      const clean = jsxClean(node.getFullText(sf));
      if (!clean.trim()) return;
      keys.add(clean.trim());
      edits.push({ start: node.getStart(sf), end: node.getEnd(), text: `{tx(${q(clean)})}` });
      wrapped++; markScope(node); return;
    }
    if ((ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) && AR.test(node.text)) {
      const why = blocked(node);
      if (why) return record(node, why);
      if (!fn) {
        const pa = node.parent;
        if (ts.isPropertyAssignment(pa) && ts.isIdentifier(pa.name) && DISPLAY_KEYS.has(pa.name.text)) {
          keys.add(node.text.trim());
          edits.push({ start: pa.getStart(sf), end: pa.getEnd(), text: `get ${pa.name.text}() { return tx(${q(node.text)}); }` });
          wrapped++; return;
        }
        if (ts.isArrayLiteralExpression(pa) && pa.elements.every((e) => ts.isStringLiteral(e))) {
          keys.add(node.text.trim());
          if (!arrays.has(pa)) { arrays.add(pa); edits.push({ start: pa.getStart(sf), end: pa.getStart(sf), text: 'txArray(' }, { start: pa.getEnd(), end: pa.getEnd(), text: ')' }); }
          wrapped++; return;
        }
        return record(node, 'module-level');
      }
      keys.add(node.text.trim());
      const text = ts.isJsxAttribute(node.parent) ? `{tx(${q(node.text)})}` : `tx(${q(node.text)})`;
      edits.push({ start: node.getStart(sf), end: node.getEnd(), text });
      wrapped++; markScope(node); return;
    }
    if (ts.isTemplateExpression(node)) {
      const pieces = [node.head.text, ...node.templateSpans.map((s) => s.literal.text)];
      if (!pieces.some((p) => AR.test(p))) return;
      const why = blocked(node);
      if (why) return record(node, why);
      if (!fn) return record(node, 'module-level');
      let key = node.head.text; const args = [];
      node.templateSpans.forEach((s, i) => { key += `{${i}}` + s.literal.text; args.push(exprText(s.expression)); });
      keys.add(key.trim());
      // drop nested edits now folded into args
      const st = node.getStart(sf), en = node.getEnd();
      for (let i = edits.length - 1; i >= 0; i--) if (edits[i].start >= st && edits[i].end <= en) edits.splice(i, 1);
      edits.push({ start: st, end: en, text: `tx(${q(key)}, ${args.join(', ')})` });
      wrapped++; markScope(node);
    }
  }
  visit(sf);
  if (!edits.length) continue;

  // Subscribe every JSX component and every hook in this file to language changes.
  function findComponents(node) {
    if ((ts.isFunctionDeclaration(node) || ts.isArrowFunction(node) || ts.isFunctionExpression(node)) && node.body && ts.isBlock(node.body)) {
      const name = fnName(node);
      const isDefaultExport = ts.isFunctionDeclaration(node) && node.modifiers?.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword);
      let hasJsx = false;
      const scan = (n) => { if (hasJsx) return; if (ts.isJsxElement(n) || ts.isJsxSelfClosingElement(n) || ts.isJsxFragment(n)) { hasJsx = true; return; } if (n !== node && ts.isFunctionLike(n) && fnName(n) && /^[A-Z]/.test(fnName(n))) return; ts.forEachChild(n, scan); };
      scan(node.body);
      const outerFn = enclosingFn(node);
      if (!outerFn && ((/^[A-Z]/.test(name) && hasJsx) || isDefaultExport && hasJsx || /^use[A-Z]/.test(name))) componentFns.add(node);
    }
    ts.forEachChild(node, findComponents);
  }
  findComponents(sf);
  function enclosingComp(n) { for (let p = n.parent; p; p = p.parent) if (componentFns.has(p)) return p; return null; }
  for (const fn of componentFns) {
    const body = fn.body;
    if (body.statements.some((s) => s.getText(sf).includes('useUiLanguage()'))) continue;
    const usesMemo = [...memoNeedsLang].some((c) => c.getStart(sf) >= fn.getStart(sf) && c.getEnd() <= fn.getEnd() && enclosingComp(c) === fn);
    edits.push({ start: body.getStart(sf) + 1, end: body.getStart(sf) + 1, text: usesMemo ? '\n  const uiLang = useUiLanguage();' : '\n  useUiLanguage();' });
  }
  for (const call of memoNeedsLang) {
    const deps = call.arguments[1];
    if (deps && ts.isArrayLiteralExpression(deps) && !deps.getText(sf).includes('uiLang')) {
      if (enclosingComp(call)) edits.push({ start: deps.getEnd() - 1, end: deps.getEnd() - 1, text: deps.elements.length ? ', uiLang' : 'uiLang' });
    }
  }

  // apply (outermost/non-overlapping, descending)
  edits.sort((a, b) => b.start - a.start || b.end - a.end);
  let out = src; let lastStart = Infinity;
  for (const e of edits) { if (e.end > lastStart && e.start !== e.end) continue; out = out.slice(0, e.start) + e.text + out.slice(e.end); lastStart = e.start; }
  const needsLang = componentFns.size > 0;
  const usesArr = out.includes('txArray(');
  const imp = `import { tx${usesArr ? ', txArray' : ''}${needsLang ? ', useUiLanguage' : ''} } from '@/lib/i18n';\n`;
  if (!/from '@\/lib\/i18n';/.test(out)) out = imp + out;
  else {
    out = out.replace(/import \{([^}]*)\} from '@\/lib\/i18n';/, (m, names) => {
      const set = new Set(names.split(',').map((s) => s.trim()).filter(Boolean)); set.add('tx'); if (usesArr) set.add('txArray'); if (needsLang) set.add('useUiLanguage');
      return `import { ${[...set].join(', ')} } from '@/lib/i18n';`;
    });
  }
  // React Compiler would cache tx() results; opt this file out so a language change re-renders text.
  if (!/^['"]use no memo['"]/.test(out)) out = `'use no memo';\n` + out;
  if (WRITE) fs.writeFileSync(file, out);
}

fs.writeFileSync(path.join(ROOT, 'lib/i18n-source-keys.json'), JSON.stringify([...keys].sort(), null, 1));
fs.writeFileSync(path.join(ROOT, 'scripts/i18n-unwrapped.txt'), remaining.join('\n') + '\n');
console.log(`wrapped=${wrapped} keys=${keys.size} unwrapped=${remaining.length}`);
const byWhy = {}; for (const r of remaining) { const w = r.match(/\[(.*?)\]/)[1]; byWhy[w] = (byWhy[w] || 0) + 1; }
console.log(byWhy);
