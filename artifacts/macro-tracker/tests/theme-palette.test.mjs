import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import colors from '../constants/colors.ts';

function luminance(hex) {
  const channels = hex.slice(1).match(/.{2}/g).map((channel) => parseInt(channel, 16) / 255);
  const linear = channels.map((value) => (
    value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  ));
  return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
}

function contrastRatio(foreground, background) {
  const [lighter, darker] = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return (lighter + 0.05) / (darker + 0.05);
}

test('new palettes have complete, readable light and dark semantic tokens', () => {
  const readablePairs = [
    ['foreground', 'background'],
    ['cardForeground', 'card'],
    ['primaryForeground', 'primary'],
    ['secondaryForeground', 'secondary'],
    ['accentForeground', 'accent'],
    ['mutedForeground', 'muted'],
  ];

  const requiredTokens = [
    'text', 'tint', 'background', 'foreground', 'card', 'cardForeground',
    'primary', 'primaryForeground', 'secondary', 'secondaryForeground',
    'muted', 'mutedForeground', 'accent', 'accentForeground', 'destructive',
    'destructiveForeground', 'border', 'input', 'protein', 'carbs', 'fat',
  ];

  for (const themeId of ['obsidian', 'rosewood', 'emeraldCalm', 'midnightOcean', 'desertSand']) {
    const palette = colors.themes[themeId];
    assert.ok(palette, `Missing selectable theme ${themeId}`);
    for (const mode of ['light', 'dark']) {
      for (const token of requiredTokens) {
        assert.match(palette[mode][token], /^#[0-9a-f]{6}$/i, `${themeId}.${mode}.${token} must be a hex token`);
      }
      for (const [foregroundKey, backgroundKey] of readablePairs) {
        const ratio = contrastRatio(palette[mode][foregroundKey], palette[mode][backgroundKey]);
        assert.ok(ratio >= 4.5, `${themeId} ${mode} ${foregroundKey} on ${backgroundKey} contrast is ${ratio.toFixed(2)}:1`);
      }
      for (const macroColor of ['protein', 'carbs', 'fat']) {
        const ratio = contrastRatio(palette[mode][macroColor], palette[mode].card);
        assert.ok(ratio >= 3, `${themeId} ${mode} ${macroColor} contrast is ${ratio.toFixed(2)}:1`);
      }
    }
  }
});

test('new themes are selectable and localized, and the default palette is unchanged', () => {
  const profileScreen = fs.readFileSync(new URL('../app/(tabs)/profile.tsx', import.meta.url), 'utf8');
  const sourceKeys = JSON.parse(fs.readFileSync(new URL('../lib/i18n-source-keys.json', import.meta.url), 'utf8'));
  const english = JSON.parse(fs.readFileSync(new URL('../lib/i18n-en.json', import.meta.url), 'utf8'));

  for (const [id, labels] of Object.entries({
    obsidian: ['أسود سبج', 'أسود حقيقي بلمسات فضية هادئة'],
    rosewood: ['خشب الورد', 'وردي توتي عميق ولمسات دافئة'],
    emeraldCalm: ['أخضر زمردي هادئ', 'أخضر طبيعي ودرجات مريحة للعين'],
    midnightOcean: ['أزرق ليلي', 'أزرق بحري هادئ وواضح'],
    desertSand: ['رملي دافئ', 'درجات رملية عربية هادئة'],
  })) {
    assert.match(profileScreen, new RegExp(`id: '${id}'`), `${id} must appear in the profile theme picker`);
    for (const label of labels) {
      assert.ok(sourceKeys.includes(label), `Missing Arabic source key: ${label}`);
      assert.ok(english[label], `Missing English translation: ${label}`);
    }
  }
  assert.equal(colors.themes.charcoalGold.light.background, '#f5f1e8');
  assert.equal(colors.themes.charcoalGold.dark.background, '#171614');
});
