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

test('citrus pulse has complete, readable light and dark palettes', () => {
  const palette = colors.themes.citrusPulse;
  const readablePairs = [
    ['foreground', 'background'],
    ['cardForeground', 'card'],
    ['primaryForeground', 'primary'],
    ['secondaryForeground', 'secondary'],
    ['accentForeground', 'accent'],
    ['mutedForeground', 'muted'],
  ];

  for (const mode of ['light', 'dark']) {
    for (const [foregroundKey, backgroundKey] of readablePairs) {
      const ratio = contrastRatio(palette[mode][foregroundKey], palette[mode][backgroundKey]);
      assert.ok(ratio >= 4.5, `${mode} ${foregroundKey} on ${backgroundKey} contrast is ${ratio.toFixed(2)}:1`);
    }

    for (const macroColor of ['protein', 'carbs', 'fat']) {
      const ratio = contrastRatio(palette[mode][macroColor], palette[mode].card);
      assert.ok(ratio >= 3, `${mode} ${macroColor} contrast is ${ratio.toFixed(2)}:1`);
    }
  }
});

test('new visual identity is selectable, localized, and leaves the default intact', () => {
  const profileScreen = fs.readFileSync(new URL('../app/(tabs)/profile.tsx', import.meta.url), 'utf8');
  const sourceKeys = JSON.parse(fs.readFileSync(new URL('../lib/i18n-source-keys.json', import.meta.url), 'utf8'));
  const english = JSON.parse(fs.readFileSync(new URL('../lib/i18n-en.json', import.meta.url), 'utf8'));

  assert.match(profileScreen, /id: 'citrusPulse'/);
  for (const label of ['نبض الحمضيات', 'ليموني حيوي مع درجات غابة عميقة']) {
    assert.ok(sourceKeys.includes(label), `Missing source key: ${label}`);
    assert.ok(english[label], `Missing English translation: ${label}`);
  }
  assert.equal(colors.themes.charcoalGold.dark.background, '#171614');
});
