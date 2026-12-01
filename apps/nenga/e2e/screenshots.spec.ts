import { test } from '@playwright/test';
import { open, pick, tab } from './helpers.ts';

// README 用のスクリーンショット（docs/）。モバイル幅で撮る
test('スクリーンショット', async ({ page }) => {
  test.setTimeout(90_000);
  await open(page);
  await page.screenshot({ path: 'docs/screenshot-top.png' });
  await page.getByTestId('proposals').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'docs/screenshot-maker.png' });
  await page.getByRole('button', { name: '案 1を書きかえる' }).click();
  await page.getByTestId('editor').fill('新年あけましておめでとうございます\n去年は、お世話になりました。');
  await page.getByTestId('checks').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'docs/screenshot-check.png' });
  await tab(page, '宛名');
  await page.getByTestId('atena-zip').fill('100-0001');
  await page.getByTestId('atena-addr1').fill('東京都千代田区千代田1-2-3');
  await page.getByTestId('atena-addr2').fill('さくらハイツ 101号室');
  await page.getByTestId('atena-sei').fill('山田');
  await page.getByTestId('atena-mei-0').fill('太郎');
  await page.getByTestId('add-person').click();
  await page.getByTestId('atena-mei-1').fill('花子');
  await page.getByTestId('hagaki').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'docs/screenshot-atena.png' });
  await tab(page, 'じまい・喪中・寒中');
  await pick(page, '種類', '喪中はがき');
  await page.getByTestId('mochu-month').selectOption('9');
  await page.getByTestId('mochu-age').fill('88');
  await page.getByTestId('special-list').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'docs/screenshot-mochu.png' });
  await tab(page, '年末年始の便利情報');
  await page.screenshot({ path: 'docs/screenshot-info.png' });
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.setViewportSize({ width: 1280, height: 860 });
  await open(page, 'business/');
  await page.screenshot({ path: 'docs/screenshot-desktop-dark.png' });
});
