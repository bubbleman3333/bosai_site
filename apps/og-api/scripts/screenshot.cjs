// LP を Playwright で確認する（1280px / 375px のスクリーンショット＋デモ操作＋事前登録）
// 使い方: サーバ起動後に node scripts/screenshot.cjs [http://localhost:8787]
// Playwright は別途インストールされている前提（package.json の依存には含めない）
const { chromium } = require('playwright');
const fs = require('node:fs');

const BASE = process.argv[2] || 'http://localhost:8787';
fs.mkdirSync('out', { recursive: true });

(async () => {
  const browser = await chromium.launch();
  const results = [];
  for (const width of [1280, 375]) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.goto(BASE + '/', { waitUntil: 'networkidle' });
    await page.waitForFunction(() => document.querySelector('#preview')?.src?.startsWith('blob:'));
    // lazy 画像を読ませるためにスクロール
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 400) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 120));
      }
      window.scrollTo(0, 0);
    });
    await page.waitForFunction(() => [...document.images].every((i) => i.complete && i.naturalWidth > 0), null, { timeout: 30000 });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    await page.screenshot({ path: `out/lp-${width}.png`, fullPage: true });
    results.push({ width, horizontalOverflowPx: overflow, errors });
    await ctx.close();
  }

  // デモ操作 → プレビュー更新 → URL コピー → 事前登録
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await ctx.newPage();
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => document.querySelector('#preview')?.src?.startsWith('blob:'));
  const before = await page.$eval('#preview', (i) => i.src);
  await page.selectOption('#f-template', 'paper');
  await page.fill('#f-title', '吾輩は猫である。名前はまだ無い。どこで生れたかとんと見当がつかぬ。');
  await page.waitForFunction((b) => document.querySelector('#preview').src !== b, before);
  await page.waitForTimeout(300);
  const url = await page.textContent('#url-out');
  await page.click('[data-copy="url-out"]');
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  await page.locator('#demo').screenshot({ path: 'out/lp-demo.png' });
  await page.click('[data-waitlist="pro"]');
  await page.fill('#wl-email', 'test@example.com');
  await page.click('#wl-submit');
  await page.waitForSelector('#wl-success:not([hidden])');
  const ok = await page.textContent('#wl-success');
  await page.screenshot({ path: 'out/lp-waitlist.png' });
  results.push({ demoUrl: url, copied: clip === url, waitlist: ok });
  console.log(JSON.stringify(results, null, 2));
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
