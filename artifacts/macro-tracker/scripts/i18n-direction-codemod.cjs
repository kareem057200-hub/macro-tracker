/* Apply the selected locale's writing direction to existing React Native JSX
 * styles without flipping I18nManager, remounting providers, or editing data.
 * Run from artifacts/macro-tracker with: node scripts/i18n-direction-codemod.cjs
 */
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const ROOT = path.resolve(__dirname, '..');
const SEARCH = ['app', 'components', 'context'];
const files = [];
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(file);
    else if (entry.isFile() && file.endsWith('.tsx')) files.push(file);
  }
}
for (const dir of SEARCH) walk(path.join(ROOT, dir));

let wrappedStyles = 0;
let updatedFiles = 0;
for (const file of files) {
  const source = fs.readFileSync(file, 'utf8');
  if (!source.includes("from '@/lib/i18n'")) continue;
  const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const edits = [];
  let hasLogicalStyle = false;
  let sawI18nImport = false;
  function visit(node) {
    if (ts.isImportDeclaration(node) && node.moduleSpecifier.text === '@/lib/i18n') {
      sawI18nImport = true;
      const names = node.importClause?.namedBindings;
      if (names && ts.isNamedImports(names)) {
        hasLogicalStyle = names.elements.some((item) => item.name.text === 'logicalStyle');
        if (!hasLogicalStyle) {
          const close = names.getEnd() - 1;
          edits.push({ start: close, end: close, text: `${names.elements.length ? ', ' : ''}logicalStyle` });
          hasLogicalStyle = true;
        }
      }
    }
    if (ts.isJsxAttribute(node) && node.name.getText(ast) === 'style' &&
        node.initializer && ts.isJsxExpression(node.initializer) && node.initializer.expression) {
      const expression = node.initializer.expression;
      if (!ts.isCallExpression(expression) || expression.expression.getText(ast) !== 'logicalStyle') {
        edits.push({
          start: node.initializer.getStart(ast),
          end: node.initializer.getEnd(),
          text: `{logicalStyle(${expression.getText(ast)})}`,
        });
        wrappedStyles++;
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(ast);
  if (!sawI18nImport || !edits.length) continue;
  edits.sort((a, b) => b.start - a.start);
  let output = source;
  for (const edit of edits) output = output.slice(0, edit.start) + edit.text + output.slice(edit.end);
  fs.writeFileSync(file, output);
  updatedFiles++;
}
console.log(`Wrapped ${wrappedStyles} React Native style props in ${updatedFiles} files.`);
