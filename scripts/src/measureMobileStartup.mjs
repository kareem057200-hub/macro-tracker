import { chromium } from 'playwright-core';
const browser = await chromium.launch({ executablePath: '/repl/tools/bin/chromium', headless: true, args: ['--no-sandbox'] });
const url = `https://${process.env.REPLIT_EXPO_DEV_DOMAIN}/profile-setup`;
const results = [];
for (const mode of ['cold', 'warm', 'slow-font']) {
  const context = await browser.newContext({ viewport: { width: 402, height: 874 } });
  const page = await context.newPage();
  if (mode === 'slow-font') await page.route(/\.ttf/, async route => {
    await new Promise(resolve => setTimeout(resolve, 3000)); await route.continue();
  });
  await page.addInitScript(() => {
    window.startupSample = { useful: null, interactive: null };
    const scan = () => {
      const text = document.body?.innerText ?? '';
      if (!window.startupSample.useful && /خلّنا|جارٍ|ماكروز/.test(text))
        window.startupSample.useful = performance.now();
      if (!window.startupSample.interactive && document.querySelector('[data-testid="profile-age"]'))
        window.startupSample.interactive = performance.now();
    };
    new MutationObserver(scan).observe(document, { subtree: true, childList: true });
  });
  for (let i = 0; i < 3; i++) {
    if (mode !== 'warm') {
      const cdp = await context.newCDPSession(page);
      await cdp.send('Network.clearBrowserCache'); await cdp.detach();
    }
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.startupSample.interactive, undefined, { timeout: 45000 });
    results.push({ mode, run: i + 1, ...await page.evaluate(() => ({
      ...window.startupSample,
      resources: performance.getEntriesByType('resource').filter(r => /ttf|clerk|entry\.bundle/.test(r.name))
        .map(r => ({ type: r.name.includes('ttf') ? 'font' : r.name.includes('entry.bundle') ? 'bundle' : 'auth', start: Math.round(r.startTime), end: Math.round(r.responseEnd) })),
      marks: performance.getEntriesByType('mark').filter(m => m.name.startsWith('macro:')).map(m => ({ name: m.name, ms: Math.round(m.startTime) })),
    })) });
  }
  await context.close();
}
await browser.close();
console.log(JSON.stringify(results, null, 2));
