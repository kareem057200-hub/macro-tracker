import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const key = 'macro-tracker-local-v1:guest:v2';
const browser = await chromium.launch({ executablePath: '/repl/tools/bin/chromium', headless: true, args: ['--no-sandbox'] });
try {
  const context = await browser.newContext({ viewport: { width: 402, height: 874 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(({ key }) => {
    localStorage.setItem('makroz.welcomeIntro.v1', '{"doneAt":1}');
    if (!localStorage.getItem('profile-test-fixture')) {
      localStorage.setItem(key, JSON.stringify({
        entries: [], waterLogs: {}, weightLogs: [], waterGoal: 2000,
        goals: { calories: 2000, protein: 130, carbs: 220, fat: 65 },
        personalProfile: { age: 30, heightCm: 175, currentWeightKg: 75, sexForFormula: 'manual', activityLevel: 'light', goal: 'maintain' },
      }));
      localStorage.setItem('profile-test-fixture', '1');
    }
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, value) {
      if (window.failDiaryWrite && k === key) throw new Error('Synthetic storage failure');
      return write.call(this, k, value);
    };
  }, { key });
  const base = `https://${process.env.REPLIT_EXPO_DEV_DOMAIN}`;
  const id = name => page.getByTestId(name);
  await page.goto(base);
  await id('subscription-circle').waitFor({ timeout: 60000 });
  assert.match(await id('subscription-card-state').textContent(), /سجّل الدخول/);
  await id('subscription-test-mode').waitFor();
  await page.screenshot({ path: '/tmp/macro-home-subscription.jpg' });
  await id('subscription-circle').click();
  await page.waitForURL('**/subscription');
  await page.goto(`${base}/profile`);
  await id('summary-value-weight').waitFor();
  assert.match(await id('summary-value-weight').textContent(), /75/);
  // Check the shortcut itself, before auto-scrolling any form input.
  await id('summary-edit-calories').click();
  await page.waitForFunction(() => {
    const box = document.querySelector('[data-testid="goal-calories"]')?.getBoundingClientRect();
    return box && box.top >= 0 && box.top < innerHeight;
  });
  await id('goal-calories').fill('0');
  await id('save-goals').click();
  await id('goals-input-error').waitFor();
  for (const [field, value] of Object.entries({ calories: '٢١٠٠', protein: '١٣٥٫٥', carbs: '٢٣٠', fat: '٦٨' })) {
    await id(`goal-${field}`).fill(value);
  }
  await id('save-goals').click();
  await id('summary-edit-weight').click();
  await id('weight-input').fill('bad');
  await id('save-weight').click();
  await id('weight-input-error').waitFor();
  await id('weight-input').fill('٧٦٫٥');
  await id('save-weight').click();
  await id('summary-edit-water').click();
  await id('water-goal-input').fill('');
  await id('save-water-goal').click();
  await id('water-input-error').waitFor();
  await id('water-goal-input').fill('٢٧٥٠');
  await id('save-water-goal').click();
  await page.waitForFunction(key => {
    const raw = JSON.parse(localStorage.getItem(key));
    const s = raw.current ?? raw;
    return s.waterGoal === 2750 && s.personalProfile.currentWeightKg === 76.5 && s.goals.calories === 2100 && s.goals.protein === 135.5;
  }, key);
  await page.reload();
  await id('summary-value-weight').waitFor();
  assert.match(await id('summary-value-weight').textContent(), /76.5/);
  assert.match(await id('summary-value-calories').textContent(), /2100/);
  assert.match(await id('summary-value-protein').textContent(), /135.5/);
  assert.match(await id('summary-value-water').textContent(), /مل/);
  await page.screenshot({ path: '/tmp/macro-profile-summary.jpg' });
  await page.evaluate(() => { window.failDiaryWrite = true; });
  await id('summary-edit-calories').click();
  await id('goal-calories').fill('2450');
  await id('save-goals').click();
  await page.getByText('تعذر قراءة أو حفظ بيانات الجهاز.', { exact: false }).waitFor();
  await page.evaluate(() => { window.failDiaryWrite = false; });
  await page.getByText('إعادة المحاولة', { exact: true }).first().click();
  await page.waitForFunction(key => {
    const raw = JSON.parse(localStorage.getItem(key));
    return (raw.current ?? raw).goals.calories === 2450;
  }, key);
  assert.deepEqual(errors, []);
  console.log('PASS: home subscription entry, test warning, navigation, targeted edit scrolling, Arabic numeric validation, profile/targets persistence, weight does not recalculate goals, failed local save and retry. No purchases/AI/accounts used.');
  await context.close();
} finally { await browser.close(); }
