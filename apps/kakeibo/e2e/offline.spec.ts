import { expect, test } from '@playwright/test';
import { stored } from './helpers.ts';

// 自動テストのブラウザでは Service Worker を自動登録しないので、ここで登録してから確かめる
test('オフライン: 一度開いたあとは、通信が切れても開いて記帳できる', async ({ page, context }) => {
  await page.goto('./');
  await page.evaluate(async () => {
    await navigator.serviceWorker.register('/bosai_site/kakeibo/sw.js', { scope: '/bosai_site/kakeibo/' });
    await navigator.serviceWorker.ready;
  });
  // Service Worker の管理下で読み直して、ページと部品をキャッシュに入れる
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await page.reload();
  await expect(page.locator('#app')).toHaveAttribute('data-mounted', '');
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('tab', { name: '記帳' })).toBeVisible();
  await page.locator('.keypad [data-key="8"]').click();
  await page.locator('.keypad [data-key="00"]').click();
  await page.getByTestId('cats').locator('[data-cat="food"]').click();
  expect((await stored(page)).books[0].entries[0].amount).toBe(800);
  await context.setOffline(false);
});
