import { expect, test } from '@playwright/test';
import { openTab } from './helpers.ts';

// スマホ幅のスクリーンショットを docs/ に保存する（見た目の確認用。比較はしない）
test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });

test('スマホ幅のスクリーンショット', async ({ page }) => {
  page.on('dialog', (d) => d.accept());
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  await page.screenshot({ path: 'docs/screenshot-top.png' });
  await page.getByRole('button', { name: 'サンプル（台湾旅行）で試してみる' }).click();
  await expect(page.locator('.transfer').first()).toBeVisible();
  await page.screenshot({ path: 'docs/screenshot-settle.png', fullPage: true });
  await openTab(page, '集計');
  await page.screenshot({ path: 'docs/screenshot-stats.png', fullPage: true });
  await openTab(page, '記録');
  await page.screenshot({ path: 'docs/screenshot-records.png' });
  await page.getByRole('button', { name: '立替を記録' }).click();
  await page.getByLabel('なにに払った？').fill('夕食');
  await page.getByRole('radio', { name: /食事/ }).check();
  await page.getByLabel('金額', { exact: true }).fill('8000+2000');
  await page.getByRole('radio', { name: '比率指定' }).check();
  await page.getByLabel('けん の比率').fill('2');
  await page.screenshot({ path: 'docs/screenshot-expense.png', fullPage: true });
  await page.getByRole('button', { name: 'やめる' }).click();
  await openTab(page, '設定');
  await page.screenshot({ path: 'docs/screenshot-settings.png', fullPage: true });
});

test('ダークモードのスクリーンショット', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.goto('./');
  await page.getByRole('button', { name: 'サンプル（台湾旅行）で試してみる' }).click();
  await expect(page.locator('.transfer').first()).toBeVisible();
  await page.screenshot({ path: 'docs/screenshot-settle-dark.png' });
});
