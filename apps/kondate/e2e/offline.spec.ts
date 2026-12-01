import { expect, test } from '@playwright/test';
import { makeWeek, stored, tab } from './helpers.ts';

// 自動テストのブラウザでは Service Worker を自動登録しないので、ここで登録してから確かめる
test('オフライン: 一度開いたあとは、通信が切れても開いて献立を作り、買い物リストをチェックできる', async ({ page, context }) => {
  await page.goto('./');
  await page.evaluate(async () => {
    await navigator.serviceWorker.register('/bosai_site/kondate/sw.js', { scope: '/bosai_site/kondate/' });
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await page.reload();
  await expect(page.locator('#app')).toHaveAttribute('data-mounted', '');
  await context.setOffline(true);
  await page.reload();
  await makeWeek(page, 55);
  await tab(page, '買い物');
  const first = page.getByTestId('shop-list').locator('li.shop-item').first();
  await first.locator('label').click();
  await expect(first.locator('input')).toBeChecked();
  expect((await stored(page)).checked.length).toBe(1);
  await context.setOffline(false);
});
