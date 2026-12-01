import { expect, test } from '@playwright/test';
import { collectExternal, makeSampleMenu, openTab } from './helpers';

test('既定ビルドで自オリジン以外へのリクエストが 0 件（全画面を巡回）', async ({ page }) => {
  const external = collectExternal(page);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // CSP 違反はコンソールのエラーとして出る
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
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

test('本番と同じヘッダー（_headers）で配信され、CSP が付いている', async ({ request }) => {
  const r = await request.get('/');
  expect(r.headers()['content-security-policy']).toContain("default-src 'self'");
  expect(r.headers()['x-frame-options']).toBe('DENY');
  expect(r.headers()['cache-control']).toBe('no-cache');
  const robots = await request.get('/robots.txt');
  expect(await robots.text()).toContain('Disallow: /');
});
