import { expect, test, type Browser, type Page } from '@playwright/test';
import { openTab, upload } from './helpers.ts';

// スマホ幅とデスクトップの両方を docs/ に保存する（mobile プロジェクトだけで実行し、ここで viewport を変える）
const sizes = [
  { name: 'mobile', width: 390, height: 844, scale: 2 },
  { name: 'desktop', width: 1280, height: 860, scale: 1 },
];

async function ctx(browser: Browser, s: (typeof sizes)[number], scheme: 'light' | 'dark') {
  const c = await browser.newContext({ viewport: { width: s.width, height: s.height }, deviceScaleFactor: s.scale, locale: 'ja-JP', colorScheme: scheme, reducedMotion: 'reduce' });
  return c.newPage();
}

/** 通知（トースト）が消えてから撮る */
const settle = (p: Page) => expect(p.locator('.toast')).toBeEmpty({ timeout: 6000 });

for (const s of sizes) {
  test(`スクリーンショット（${s.name}）`, async ({ browser }) => {
    const page = await ctx(browser, s, 'light');
    await page.goto('./');
    await page.screenshot({ path: `docs/${s.name}-top.png` });
    await upload(page, 'photo-gps.jpg', 'alpha.png', 'rotated-exif6.jpg');
    await page.getByTestId('item').first().getByRole('button', { name: /を選ぶ/ }).click();
    await page.getByTestId('target-on').check();
    await page.getByRole('button', { name: '200KB', exact: true }).click();
    await page.getByTestId('target-result').waitFor();
    if (s.name === 'mobile') await page.locator('.viewer').scrollIntoViewIfNeeded();
    await settle(page);
    await page.screenshot({ path: `docs/${s.name}-compress.png` });
    await page.close();

    const m = await ctx(browser, s, 'light');
    await m.goto('./mercari/');
    await upload(m, 'photo-gps.jpg');
    if (s.name === 'mobile') await m.locator('.viewer').scrollIntoViewIfNeeded();
    await settle(m);
    await m.screenshot({ path: `docs/${s.name}-mercari-crop.png` });
    await m.close();

    const d = await ctx(browser, s, 'dark');
    await d.goto('./exif-sakujo/');
    await upload(d, 'photo-gps.jpg');
    await openTab(d, 'EXIF・名前');
    if (s.name === 'mobile') await d.locator('.set-col').scrollIntoViewIfNeeded();
    await settle(d);
    await d.screenshot({ path: `docs/${s.name}-dark-exif.png` });
    await d.close();
  });
}
