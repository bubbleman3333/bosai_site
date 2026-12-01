import { test } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const DIR = resolve(import.meta.dirname, '../docs');
mkdirSync(DIR, { recursive: true });

for (const scheme of ['light', 'dark'] as const) {
  test(`スクリーンショット（スマホ・${scheme}）`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto('./');
    await page.screenshot({ path: `${DIR}/top-${scheme}.png` });
    await page.goto('./shohizei-keisan-hasu/');
    await page.screenshot({ path: `${DIR}/article-${scheme}.png` });
    await page.locator('#s3').scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${DIR}/article-table-${scheme}.png` });
  });
}

test('スクリーンショット（PC）', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.goto('http://localhost:4199/bosai_site/guide/');
  await page.screenshot({ path: `${DIR}/top-desktop.png` });
  await page.goto('http://localhost:4199/bosai_site/guide/gensen-choshu-keisan/');
  await page.screenshot({ path: `${DIR}/article-desktop.png`, fullPage: true });
  await page.close();
});
