import { expect, test } from '@playwright/test';
import { row, stored, tick } from './helpers.ts';

// 自動テストのブラウザでは Service Worker を自動登録しないので、ここで登録してから確かめる
test('オフライン: 一度開いたあとは、通信が切れても開いてリストを作り、チェックできる', async ({ page, context }) => {
  await page.goto('./');
  await page.evaluate(async () => {
    await navigator.serviceWorker.register('/bosai_site/mochimono/sw.js', { scope: '/bosai_site/mochimono/' });
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await page.reload();
  await expect(page.locator('#app')).toHaveAttribute('data-mounted', '');
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('tab', { name: /つくる/ })).toBeVisible();
  await page.getByTestId('tpl-grid').locator('[data-tpl="camp"]').click();
  await page.getByTestId('create').click();
  await tick(page, 'ランタン');
  await expect(row(page, 'ランタン').locator('input')).toBeChecked();
  expect((await stored(page)).lists[0].items.find((i: { name: string }) => i.name === 'ランタン').done).toBe(true);
  await context.setOffline(false);
});
