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
    'app/privacy-policy.tsx',
    'app/body-progress.tsx',
    'app/quick-food.tsx',
    'app/manual-food.tsx',
    'app/recipes.tsx',
    'app/share-recipe.tsx',
    'app/meal-suggestions.tsx',
    'components/ExerciseAssistant.tsx',
    'components/ExerciseAssistantViews.tsx',
    'components/WorkoutLiveCoach.tsx',
    'components/GuestBanner.tsx',
    'components/MacroUI.tsx',
  ]) {
    const output = transpile(file);
    assert.match(output, /@\/components\/AppTypography/, file);
    assert.doesNotMatch(output, /import\s*\{[^}]*\bText\b[^}]*\}\s*from\s*['"]react-native['"]/, file);
  }
});

test('AI provider details live on the settings privacy page, not in daily analysis prompts', () => {
  const flowFiles = [
    'app/(tabs)/coach.tsx',
    'app/body-progress.tsx',
    'app/quick-food.tsx',
    'app/manual-food.tsx',
    'app/recipes.tsx',
    'app/meal-suggestions.tsx',
    'components/ExerciseAssistant.tsx',
    'components/WorkoutLiveCoach.tsx',
  ];
  for (const file of flowFiles) {
    const source = readFileSync(path.join(packageRoot, file), 'utf8');
    assert.doesNotMatch(source, /tx\(\s*['"][^'"]*(?:OpenAI|Replit)[^'"]*['"]\s*\)/, file);
    for (const oldConsentId of [
      'food-ai-consent',
      'assistant-photo-consent',
      'recipe-import-consent',
      'lighter-alternative-consent',
      'accept-ai-consent',
      'revoke-ai-consent',
    ]) {
      assert.ok(!source.includes(oldConsentId), `${file} still contains ${oldConsentId}`);
    }
  }

  const policy = readFileSync(path.join(packageRoot, 'app/privacy-policy.tsx'), 'utf8');
  assert.match(policy, /OpenAI/);
  assert.match(policy, /Replit/);
});

test('extra nutrients use two columns and one shared empty state', () => {
  const source = readFileSync(path.join(packageRoot, 'app/(tabs)/index.tsx'), 'utf8');
  for (const label of ['الألياف الغذائية', 'السكريات الكلية', 'الصوديوم', 'الحديد']) {
    assert.ok(source.includes(label), `missing primary nutrient ${label}`);
  }
  for (const label of ['البوتاسيوم', 'فيتامين ب12', 'الكالسيوم', 'فيتامين د']) {
    assert.ok(source.includes(label), `missing expandable nutrient ${label}`);
  }
  assert.match(source, /testID="toggle-more-nutrients"/);
  assert.match(source, /testID="nutrient-empty-message"/);
  assert.match(source, /width:\s*'48%'/);
});

test('home integrates streak, calorie, and sharing controls without duplicate cards', () => {
  const home = readFileSync(path.join(packageRoot, 'app/(tabs)/index.tsx'), 'utf8');
  const quickAdd = readFileSync(path.join(packageRoot, 'components/QuickAddSheet.tsx'), 'utf8');
  const toolbarStart = home.indexOf('<View style={logicalStyle(styles.topline)}>');
  const toolbarEnd = home.indexOf('<UpdateBanner', toolbarStart);
  const toolbar = home.slice(toolbarStart, toolbarEnd);
  assert.ok(toolbar.indexOf('SubscriptionEntry') < toolbar.indexOf('open-workouts'));
  assert.ok(toolbar.indexOf('open-workouts') < toolbar.indexOf('<LanguageToggle'));
  assert.ok(toolbar.indexOf('<LanguageToggle') < toolbar.indexOf('open-guide'));
  assert.match(home, /<WeekdayCalendar[\s\S]*?streakDays=\{loggingStreak\.days\}/);
  assert.match(home, /const STREAK_COLOR = '#22C55E'/);
  assert.match(home, /topHero=\{\(/);
  assert.match(home, /testID="share-daily-achievement"/);
  assert.doesNotMatch(home, /<StreakHeroCard/);
  assert.doesNotMatch(home, /testID="open-recipes"/);
  assert.doesNotMatch(home, /testID="open-achievement-share"/);
  assert.doesNotMatch(home, /calorieSummary/);
  assert.doesNotMatch(home, /<SubscriptionEntry variant="card"/);
  assert.doesNotMatch(home, /وجبة أمس بضغطة/);
  assert.doesNotMatch(home, /styles\.quickGrid/);
  assert.match(quickAdd, /testID="quick-add-repeat-meal"/);
});

test('the root loads IBM Plex Arabic weights and desktop pages cap at 1080px', () => {
  const rootLayout = readFileSync(path.join(packageRoot, 'app/_layout.tsx'), 'utf8');
  for (const weight of ['400Regular', '500Medium', '600SemiBold', '700Bold']) {
    assert.ok(rootLayout.includes(`IBMPlexSansArabic_${weight}`), `missing Arabic font weight ${weight}`);
  }

  const macroUi = readFileSync(path.join(packageRoot, 'components/MacroUI.tsx'), 'utf8');
  assert.match(macroUi, /maxWidth:\s*1080\b/);
});

test('quick add opens a focused favorites view with a working return path', () => {
  const quickAdd = readFileSync(path.join(packageRoot, 'components/QuickAddSheet.tsx'), 'utf8');
  const search = readFileSync(path.join(packageRoot, 'app/(tabs)/search.tsx'), 'utf8');
  assert.match(quickAdd, /params:\s*\{\s*view:\s*'favorites',\s*solo:\s*'1'\s*\}/);
  assert.match(search, /requestedSolo === '1' && view === 'favorites'/);
  assert.match(search, /testID="favorites-solo-back"/);
});

test('catalog views use a debounced two-column virtualized list and explicit route state', () => {
  const search = readFileSync(path.join(packageRoot, 'app/(tabs)/search.tsx'), 'utf8');
  const quickAdd = readFileSync(path.join(packageRoot, 'components/QuickAddSheet.tsx'), 'utf8');
  const layout = readFileSync(path.join(packageRoot, 'app/(tabs)/_layout.tsx'), 'utf8');
  assert.match(layout, /name="search"[\s\S]*?href:\s*null/);
  assert.match(quickAdd, /view:\s*'restaurants'/);
  assert.match(search, /router\.setParams\(\{\s*view:\s*'catalog'\s*\}\)/);
  assert.match(search, /setTimeout\(\(\)\s*=>\s*setDebouncedTerm\(term\),\s*120\)/);
  assert.match(search, /const gridRows = useMemo\(\(\) => chunkIntoPairs\(gridItems\)/);
  assert.equal((search.match(/<VirtualizedPage/g) ?? []).length, 3);
  assert.match(search, /AbortController/);
  assert.doesNotMatch(search, /تمت مزامنة المفضلة مع حسابك/);
  assert.match(search, /testID="favorites-sync-retry"/);
  assert.match(search, /{favorites\.length}/);
});

test('voice retry copy and transcription response format avoid duplicate errors', () => {
  const quickFood = readFileSync(path.join(packageRoot, 'app/quick-food.tsx'), 'utf8');
  const audioClient = readFileSync(path.resolve(packageRoot, '../../lib/integrations-openai-ai-server/src/audio/client.ts'), 'utf8');
  const transcriptionRoute = readFileSync(path.resolve(packageRoot, '../../artifacts/api-server/src/routes/food-transcription.ts'), 'utf8');
  assert.match(quickFood, /التسجيل جاهز — اضغط لإعادة المحاولة/);
  assert.doesNotMatch(quickFood, /problem && !voice\.recording/);
  assert.match(audioClient, /response_format:\s*"json"/);
  assert.doesNotMatch(audioClient, /response_format:\s*"verbose_json"/);
  assert.match(transcriptionRoute, /upstreamStatus === 400 \|\| upstreamStatus === 415 \? 422 : 503/);
});

test('shared recipe card shows serving macros and ingredient amounts', () => {
  const source = readFileSync(path.join(packageRoot, 'app/share-recipe.tsx'), 'utf8');
  assert.match(source, /القيم الغذائية للحصة الواحدة/);
  assert.match(source, /recipe\.recipe\.ingredients\.map/);
  assert.match(source, /formatAmount\(item\.amount\)/);
  assert.match(source, /macroColumns\.map/);
});
