import { expect, test } from '@playwright/test';
import { collectExternal, makeSampleMenu, openTab } from './helpers';

test('既定ビルドで自オリジン以外へのリクエストが 0 件（全画面を巡回）', async ({ page }) => {
  const external = collectExternal(page);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const href = await makeSampleMenu(page);
  await openTab(page, '#/signs');
  await page.locator('[data-sign-id="wifi"]').click();
  await page.goto(href);
  await expect(page.locator('.viewer')).toBeVisible();
  await page.goto('/#m=broken');
  await expect(page.locator('.viewer-error')).toBeVisible();
  expect(external).toEqual([]);
  expect(errors).toEqual([]);
});
