import { expect, test } from '@playwright/test';
import { fillYen, tab } from './helpers.ts';

// 自動テストのブラウザでは Service Worker を自動登録しないので、ここで登録してから確かめる
test('オフライン: 一度開いたあとは、通信が切れても開いて計算できる', async ({ page, context }) => {
  await page.goto('./');
  await page.evaluate(async () => {
    await navigator.serviceWorker.register('/bosai_site/sumai/sw.js', { scope: '/bosai_site/sumai/' });
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await page.reload();
  await expect(page.locator('#app')).toHaveAttribute('data-mounted', '');
  await context.setOffline(true);
  await page.reload();
  await tab(page, '初期費用');
  await fillYen(page, 'b-rent', 80000);
  await expect(page.getByTestId('shoki-total')).toBeVisible();
  await context.setOffline(false);
});
