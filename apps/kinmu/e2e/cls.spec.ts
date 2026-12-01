import { expect, test } from '@playwright/test';

// ツール本体（#app）は JS で後から描画される。その前に下の説明文が見えていると、
// 描画で押し下げられて見た目がずれる（CLS）。描画前は隠し、描画後に表示することを確かめる。
for (const path of ['./', 'kaigo/', 'jidou/']) {
  test(`読み込み時に説明文が押し下げられない（CLS 0.05 未満）: ${path}`, async ({ page }) => {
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
