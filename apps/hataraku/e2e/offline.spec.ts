import { expect, test } from '@playwright/test';
import { fillNum, tab } from './helpers.ts';

// 自動テストのブラウザでは Service Worker を自動登録しないので、ここで登録してから確かめる
test('オフライン: 一度開いたあとは、通信が切れても開いて計算できる', async ({ page, context }) => {
  await page.goto('./');
  await page.evaluate(async () => {
    await navigator.serviceWorker.register('/bosai_site/hataraku/sw.js', { scope: '/bosai_site/hataraku/' });
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await page.reload();
  await expect(page.locator('#app')).toHaveAttribute('data-mounted', '');
  await context.setOffline(true);
  await page.reload();
  await tab(page, '換算');
  await fillNum(page, 'c-amount', 1500);
  await expect(page.getByTestId('c-monthly')).toBeVisible();
  await context.setOffline(false);
});
