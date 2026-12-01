import { expect, test } from '@playwright/test';
import { tab } from './helpers.ts';

// README 用のスクリーンショット（docs/）
test.use({ deviceScaleFactor: 2 });

test('スクリーンショット', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1360, height: 900 });
  await page.goto('./');
  await page.getByRole('button', { name: '例を入れる' }).click();
  await tab(page, '書き出し');
  await page.locator('.tool').screenshot({ path: 'docs/screenshot-top.png' });

  await page.goto('juusho-bunkatsu/');
  await page.getByRole('button', { name: '例を入れる' }).click();
  await page.getByRole('button', { name: '分ける', exact: true }).click();
  await page.getByRole('button', { name: '都道府県' }).click();
  await page.locator('.tool').screenshot({ path: 'docs/screenshot-split.png' });

  await page.goto('csv-sabun/');
  await page.getByRole('button', { name: '例を入れる' }).click();
  await page.getByRole('button', { name: '名簿_旧（例）', exact: true }).click();
  await tab(page, '複数の表');
  await page.getByRole('button', { name: '差分を出す' }).click();
  await page.locator('.tool').screenshot({ path: 'docs/screenshot-diff.png' });

  await page.goto('csv-shukei/');
  await page.getByRole('button', { name: '例を入れる' }).click();
  await page.getByTestId('pv-val').selectOption('金額');
  await page.locator('.tool').screenshot({ path: 'docs/screenshot-stats.png' });

  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('vlookup/');
  await page.getByRole('button', { name: '例を入れる' }).click();
  await expect(page.getByTestId('join-left')).toHaveValue('会員番号');
  await page.screenshot({ path: 'docs/screenshot-dark.png' });

  await page.emulateMedia({ colorScheme: 'light' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('csv-mojibake/');
  await page.getByRole('button', { name: '例を入れる' }).click();
  await page.screenshot({ path: 'docs/screenshot-mobile.png', fullPage: false });
});
