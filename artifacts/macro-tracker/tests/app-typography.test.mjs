import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { transformSync } from '@babel/core';

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const typographyPlugin = require('../babel-plugin-app-typography.cjs');

function transpile(relativePath) {
  const filename = path.join(packageRoot, relativePath);
  const source = readFileSync(filename, 'utf8');
  const result = transformSync(source, {
    filename,
    configFile: false,
    babelrc: false,
    parserOpts: { sourceType: 'module', plugins: ['typescript', 'jsx'] },
    plugins: [typographyPlugin],
  });
  return result?.code ?? '';
}

test('main tabs and guest banner route native text through the localized font wrapper', () => {
  for (const file of [
    'app/(tabs)/index.tsx',
    'app/(tabs)/search.tsx',
    'app/(tabs)/history.tsx',
    'app/(tabs)/profile.tsx',
    'app/(tabs)/coach.tsx',
    'components/GuestBanner.tsx',
    'components/MacroUI.tsx',
  ]) {
    const output = transpile(file);
    assert.match(output, /@\/components\/AppTypography/, file);
    assert.doesNotMatch(output, /import\s*\{[^}]*\bText\b[^}]*\}\s*from\s*['"]react-native['"]/, file);
  }
});

test('the root loads IBM Plex Arabic weights and desktop pages cap at 1080px', () => {
  const rootLayout = readFileSync(path.join(packageRoot, 'app/_layout.tsx'), 'utf8');
  for (const weight of ['400Regular', '500Medium', '600SemiBold', '700Bold']) {
    assert.ok(rootLayout.includes(`IBMPlexSansArabic_${weight}`), `missing Arabic font weight ${weight}`);
  }

  const macroUi = readFileSync(path.join(packageRoot, 'components/MacroUI.tsx'), 'utf8');
  assert.match(macroUi, /maxWidth:\s*1080\b/);
});
