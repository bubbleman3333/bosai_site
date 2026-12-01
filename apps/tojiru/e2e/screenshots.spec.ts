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

/** 通知（トースト）が消え、サムネイルが描かれてから撮る */
async function settle(p: Page) {
  await expect(p.locator('.toast')).toBeEmpty({ timeout: 8000 });
  // 画面に見えているサムネイルが描き終わるまで（見えていないものは遅延して描く）
  await expect
    .poll(() => p.locator('.spin').evaluateAll((els) => els.filter((e) => { const r = e.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; }).length), { timeout: 10_000 })
    .toBe(0);
}

for (const s of sizes) {
  test(`スクリーンショット（${s.name}）`, async ({ browser }) => {
    test.setTimeout(90_000);
    const page = await ctx(browser, s, 'light');
    await page.goto('./');
    await page.screenshot({ path: `docs/${s.name}-top.png` });
    await upload(page, ['a4-3p.pdf', 'land-2p.pdf', 'chapters-6p.pdf', 'photo.jpg'], 12);
    await page.getByTestId('page').nth(3).locator('input.sel').click();
    await page.getByTestId('page').nth(4).locator('input.sel').click();
    if (s.name === 'mobile') await page.locator('.toolbar').scrollIntoViewIfNeeded();
    await settle(page);
    await page.screenshot({ path: `docs/${s.name}-merge.png` });
    await page.close();

    const sp = await ctx(browser, s, 'light');
    await sp.goto('./bunkatsu/');
    await upload(sp, ['chapters-6p.pdf'], 6);
    await sp.getByRole('radio', { name: 'しおり（目次）ごと' }).check();
    if (s.name === 'mobile') await sp.locator('.panel').scrollIntoViewIfNeeded();
    await settle(sp);
    await sp.screenshot({ path: `docs/${s.name}-split.png` });
    await sp.close();

    const d = await ctx(browser, s, 'dark');
    await d.goto('./page-bangou/');
    await upload(d, ['a4-3p.pdf', 'rotated.pdf'], 4);
    await openTab(d, '番号・透かし');
    await d.getByTestId('wm-on').check();
    await d.getByTestId('num-format').selectOption('n/total');
    if (s.name === 'mobile') await d.locator('.grid').scrollIntoViewIfNeeded();
    await settle(d);
    await d.screenshot({ path: `docs/${s.name}-dark-stamp.png` });
    await d.close();
  });
}
