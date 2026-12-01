import { expect, test } from '@playwright/test';
import { box, open, tab, typeLine } from './helpers.ts';

// README 用のスクリーンショット（docs/）。mobile プロジェクトだけで撮る（ビューポートは各テストで指定）
const DIR = 'docs';

test('スクリーンショット', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1280, height: 900 });
  await open(page);
  await page.screenshot({ path: `${DIR}/screenshot-top.png` });
  await tab(page, '文章');
  await page.getByRole('button', { name: /日常の短文/ }).click();
  await typeLine(page);
  const rest = (await box(page).getAttribute('data-rest'))!;
  await page.keyboard.type(rest.slice(0, 6));
  await page.locator('.play').scrollIntoViewIfNeeded();
  await page.locator('.play').screenshot({ path: `${DIR}/screenshot-play.png` });
  await page.keyboard.press('Escape');
  await tab(page, '練習');
  await page.getByRole('button', { name: /^ホームポジション/ }).click();
  for (let i = 0; i < 10; i++) await typeLine(page);
  await expect(page.locator('.result')).toBeVisible();
  await page.locator('.result').screenshot({ path: `${DIR}/screenshot-result.png` });
  await tab(page, '記録');
  await page.locator('.growth').screenshot({ path: `${DIR}/screenshot-growth.png` });
  await page.emulateMedia({ colorScheme: 'dark' });
  await tab(page, '練習');
  await page.locator('button[data-course="top"]').click();
  await page.locator('.play').screenshot({ path: `${DIR}/screenshot-dark.png` });
  await page.keyboard.press('Escape');
  await page.emulateMedia({ colorScheme: 'light' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('sokutei/');
  await page.screenshot({ path: `${DIR}/screenshot-mobile.png` });
});
