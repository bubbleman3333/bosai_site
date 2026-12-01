import { test } from '@playwright/test';
import { open, pick, tab } from './helpers.ts';

// README 用のスクリーンショット（docs/）。モバイル幅で撮る
test('スクリーンショット', async ({ page }) => {
  test.setTimeout(90_000);
  await open(page);
  await page.screenshot({ path: 'docs/screenshot-top.png' });
  await pick(page, '場面', '香典');
  await page.getByTestId('amount').fill('20000');
  await page.getByTestId('result').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'docs/screenshot-soba.png' });
  await page.getByTestId('amount').fill('10000');
  await tab(page, '書き方');
  await page.getByTestId('k-name').fill('山田太郎');
  await page.getByTestId('figures').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'docs/screenshot-kakikata.png' });
  await tab(page, 'のし紙印刷');
  await page.getByTestId('preset').selectOption('uchiiwai');
  await page.getByTestId('noshi-names').fill('山田太郎\n山田花子');
  await page.getByTestId('preview').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'docs/screenshot-noshigami.png' });
  await page.emulateMedia({ media: 'print' });
  await page.locator('#print-root .sheet').screenshot({ path: 'docs/print-a4.png' });
  await page.emulateMedia({ media: 'screen' });
  await tab(page, 'お返し');
  for (const [n, a] of [['山田一郎', '10000'], ['佐藤花子', '30000']]) {
    await page.getByTestId('ok-name').fill(n);
    await page.getByTestId('ok-amount').fill(a);
    await page.getByTestId('ok-add').click();
  }
  await page.getByTestId('ok-list').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'docs/screenshot-okaeshi.png' });
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.setViewportSize({ width: 1280, height: 860 });
  await open(page, 'kouden-kakikata/');
  await page.screenshot({ path: 'docs/screenshot-desktop-dark.png' });
});
