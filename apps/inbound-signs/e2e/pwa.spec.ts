import { expect, test, type Page } from '@playwright/test';
import { makeSampleMenu } from './helpers';

async function waitForSwControl(page: Page) {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise<void>((resolve) => navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), { once: true }));
    }
  });
}

test('manifest と Service Worker が配信される', async ({ request }) => {
  const m = await (await request.get('/manifest.webmanifest')).json();
  expect(m).toMatchObject({ lang: 'ja', start_url: './', display: 'standalone', background_color: '#F7F3E8', theme_color: '#C8371F' });
  expect(m.icons).toHaveLength(3);
  expect((await request.get('/sw.js')).status()).toBe(200);
});

test('一度読み込んだあとオフラインで再読み込みしても、作成画面と閲覧ページが表示される', async ({ page, context }) => {
  const href = await makeSampleMenu(page);
  await waitForSwControl(page);
  // 閲覧ページも一度開いておく（同じ index.html とアセット）
  const v = await context.newPage();
  await v.goto(href);
  await expect(v.locator('.v-item')).toHaveCount(3);

  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('.app-header')).toBeVisible();
  await expect(page.locator('.item-row')).toHaveCount(3);
  await v.reload();
  await expect(v.locator('.v-item')).toHaveCount(3);
  await expect(v.locator('.viewer')).toContainText('Shrimp Tempura');
  await context.setOffline(false);
});
