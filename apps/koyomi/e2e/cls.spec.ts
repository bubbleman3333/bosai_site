import { expect, test } from '@playwright/test';

// ツール本体（#app）は JS で後から描画される。描画で下の説明文が押し下げられないこと（CLS）を確かめる。
for (const path of ['./', '2027-gekkan/', 'takujou/']) {
  test(`読み込み時のレイアウトのずれ（CLS 0.05 未満）・描画後は説明文が見える（${path}）`, async ({ page }) => {
    await page.addInitScript(() => {
      (window as unknown as { __cls: number }).__cls = 0;
      new PerformanceObserver((list) => {
        for (const e of list.getEntries() as unknown as { value: number; hadRecentInput: boolean }[]) {
          if (!e.hadRecentInput) (window as unknown as { __cls: number }).__cls += e.value;
        }
      }).observe({ type: 'layout-shift', buffered: true });
    });
    await page.goto(path);
    await expect(page.locator('#app')).toHaveAttribute('data-mounted', '');
    await page.waitForTimeout(300);
    await page.locator('#about').scrollIntoViewIfNeeded();
    await expect(page.locator('#about')).toBeVisible();
    const cls = await page.evaluate(() => (window as unknown as { __cls: number }).__cls);
    expect(cls).toBeLessThan(0.05);
  });
}

test('JS が動かないときは説明文がそのまま見える', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('./');
  await page.locator('#about').scrollIntoViewIfNeeded();
  await expect(page.locator('#about')).toBeVisible();
  await ctx.close();
});
