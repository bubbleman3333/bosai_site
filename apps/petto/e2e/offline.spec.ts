import { expect, test } from '@playwright/test';
import { NOW, SAMPLE, seed, stored } from './helpers.ts';

// 自動テストのブラウザでは Service Worker を自動登録しないので、ここで登録してから確かめる
test('オフライン: 一度開いたあとは、通信が切れても開いてチェックできる', async ({ page, context }) => {
  await page.clock.install({ time: NOW });
  await seed(page, SAMPLE);
  await page.goto('./');
  await page.evaluate(async () => {
    await navigator.serviceWorker.register('/bosai_site/petto/sw.js', { scope: '/bosai_site/petto/' });
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await page.reload();
  await expect(page.locator('#app')).toHaveAttribute('data-mounted', '');
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('tab', { name: 'ホーム' })).toBeVisible();
  await page.getByTestId('checks').locator('[data-check="water"]').click();
  expect((await stored(page)).checks.p1['2026-12-11']).toContain('water');
  await context.setOffline(false);
});
