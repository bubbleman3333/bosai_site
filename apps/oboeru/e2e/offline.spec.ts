import { expect, test } from '@playwright/test';
import { stored } from './helpers.ts';

// 自動テストのブラウザでは Service Worker を自動登録しないので、ここで登録してから確かめる
test('オフライン: 一度開いたあとは、通信が切れても開いて学習できる', async ({ page, context }) => {
  await page.goto('./');
  await page.evaluate(async () => {
    await navigator.serviceWorker.register('/bosai_site/oboeru/sw.js', { scope: '/bosai_site/oboeru/' });
    await navigator.serviceWorker.ready;
  });
  // Service Worker の管理下で読み直して、ページと部品をキャッシュに入れる
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await page.reload();
  await expect(page.locator('#app')).toHaveAttribute('data-mounted', '');
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('tab', { name: 'ホーム' })).toBeVisible();
  await page.locator('[data-sample="kotowaza"]').click();
  await page.getByTestId('start-all').click();
  await page.keyboard.press('Space');
  await page.keyboard.press('3');
  expect((await stored(page)).log[Object.keys((await stored(page)).log)[0]].n).toBe(1);
  await context.setOffline(false);
});
