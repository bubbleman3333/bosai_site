import { expect, test } from '@playwright/test';
import { results } from './helpers.ts';

// 自動テストのブラウザでは Service Worker を自動登録しないので、ここで登録してから確かめる
test('オフライン: 一度開いたあとは、通信が切れても開いて生成・ハッシュ計算ができる', async ({ page, context }) => {
  await page.goto('./');
  await page.evaluate(async () => {
    await navigator.serviceWorker.register('/bosai_site/kagi/sw.js', { scope: '/bosai_site/kagi/' });
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await page.reload();
  await expect(page.locator('#app')).toHaveAttribute('data-mounted', '');
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('#app')).toHaveAttribute('data-mounted', '');
  expect(await results(page)).toHaveLength(5);
  await page.getByRole('tab', { name: 'ハッシュ' }).click();
  await page.getByLabel('ハッシュを計算する文字列（UTF-8）').fill('abc');
  await expect(page.getByTestId('digest-SHA-256')).toHaveText('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  await context.setOffline(false);
});
