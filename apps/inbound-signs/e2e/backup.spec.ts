import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { addDishes, gotoFresh, openTab, SAMPLE_DISHES, setShopName } from './helpers';

test('エクスポート → すべて消す → インポートで元に戻る', async ({ page }) => {
  await gotoFresh(page, '#/menu');
  await setShopName(page, '居酒屋さくら', 'Izakaya Sakura');
  await addDishes(page, SAMPLE_DISHES);
  await openTab(page, '#/shop');
  await page.locator('input[name=wifiPassword]').fill('secret');
  await expect(page.getByTestId('backup-wifi-note')).toContainText('Wi-Fi のパスワード');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('backup-save').click()]);
  expect(dl.suggestedFilename()).toMatch(/^inbound-signs-backup-\d{8}\.json$/);
  const file = await dl.path();
  const json = JSON.parse(await readFile(file, 'utf8'));
  expect(json).toMatchObject({ app: 'inbound-signs', schema: 2 });

  await openTab(page, '#/menu');
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'すべて消す' }).click();
  await expect(page.locator('.item-row')).toHaveCount(0);

  await openTab(page, '#/shop');
  page.once('dialog', (d) => d.accept());
  await page.getByTestId('backup-file').setInputFiles(file);
  await expect(page.getByTestId('backup-msg')).toHaveText('バックアップから復元しました。');
  await openTab(page, '#/menu');
  await expect(page.locator('.item-row')).toHaveCount(3);
  await expect(page.locator('.item-row input[name=en]').first()).toHaveValue('Soy Sauce Ramen');
});

test('別のアプリのファイルは理由を出して拒否する', async ({ page }) => {
  await gotoFresh(page, '#/shop');
  await page.getByTestId('backup-file').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"app":"other"}') });
  await expect(page.getByTestId('backup-msg')).toHaveText('このアプリのバックアップファイルではありません。');
  await page.getByTestId('backup-file').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('not json') });
  await expect(page.getByTestId('backup-msg')).toContainText('JSON 形式ではありません');
});
