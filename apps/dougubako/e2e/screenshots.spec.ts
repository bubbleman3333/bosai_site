import { expect, test } from '@playwright/test';
import { resolve } from 'node:path';

// docs/ に README 用のスクリーンショットを書き出す（mobile プロジェクトだけで実行。幅は個別に指定）
const out = (f: string) => resolve(import.meta.dirname, '../docs', f);

test('スクリーンショット', async ({ browser }) => {
  for (const [w, h, prefix] of [[1280, 860, 'desktop'], [390, 844, 'mobile']] as const) {
    for (const scheme of ['light', 'dark'] as const) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, colorScheme: scheme, locale: 'ja-JP' });
      const page = await ctx.newPage();
      const base = 'http://localhost:4197/bosai_site/tools/';
      await page.goto(base);
      await page.evaluate(() => localStorage.setItem('dougubako:v1:favs', '["mojikazoe","qrin","komado"]'));
      await page.reload();
      if (scheme === 'light') {
        await page.screenshot({ path: out(`${prefix}-top.png`) });
        await page.getByLabel('やりたいことで探す').fill('pdf');
        await expect(page.locator('.hits')).toBeVisible();
        await page.screenshot({ path: out(`${prefix}-search.png`) });
        await page.goto(`${base}okane/`);
        await page.screenshot({ path: out(`${prefix}-category.png`) });
      } else {
        await page.locator('#favs').scrollIntoViewIfNeeded();
        await page.evaluate(() => window.scrollTo(0, (document.getElementById('favs')!.offsetTop ?? 0) - 16));
        await page.screenshot({ path: out(`${prefix}-dark-favs.png`) });
        await page.goto(`${base}desktop/`);
        await page.screenshot({ path: out(`${prefix}-dark-desktop.png`) });
      }
      await ctx.close();
    }
  }
});
