import { expect, test } from '@playwright/test';
import { collectErrors, noHorizontalScroll } from './helpers';

test('7. ダッシュボード: キー発行 → 使用量 0 → 1 枚生成 → 使用量 1、署名ツールの URL が 200', async ({ page, request }, info) => {
  const errors = collectErrors(page);
  await page.goto('/dashboard');
  await page.fill('#issue-email', `e2e-${info.project.name}-${Date.now()}@example.com`);
  await page.click('#issue-form button[type=submit]');
  await expect(page.locator('#issued')).toBeVisible();
  const key = (await page.textContent('#issued-key'))!.trim();
  const secret = (await page.textContent('#issued-secret'))!.trim();
  expect(key).toMatch(/^og_live_/);
  expect(secret).toMatch(/^og_sec_/);

  // 使用量 0
  await page.click('#usage-form button[type=submit]');
  await expect(page.locator('#u-used')).toContainText('0 / 1,000');
  await expect(page.locator('#u-chart svg')).toBeVisible();

  // 1 枚生成 → 使用量 1
  // キャッシュヒットは数えないので、他のプロジェクトと被らないタイトルにする
  const r = await request.get(`/api/og?title=${encodeURIComponent(`ダッシュボード E2E ${info.project.name} ${Date.now()}`)}&key=${key}`);
  expect(r.status()).toBe(200);
  await page.click('#usage-form button[type=submit]');
  await expect(page.locator('#u-used')).toContainText('1 / 1,000');
  await expect(page.locator('#u-templates')).toContainText('blog');

  // 署名ツール（secret は発行時に自動入力される）
  const base = new URL(page.url()).origin;
  await page.fill('#sign-url', `${base}/api/og?title=${encodeURIComponent('署名ツール')}&key=${key}`);
  await expect(page.locator('#sign-secret')).toHaveValue(secret);
  await page.click('#sign-form button[type=submit]');
  await expect(page.locator('#sign-check')).toContainText('200 OK');
  const signed = (await page.textContent('#sign-out'))!.trim();
  expect(signed).toMatch(/&sig=[A-Za-z0-9_-]{32}$/);
  expect((await request.get(signed)).status()).toBe(200);
  // 1 文字変えると 400
  expect((await request.get(signed.replace('title=', 'title=X'))).status()).toBe(400);

  // キーの設定: Free は制限設定がグレーアウト
  await page.click('#settings-load button[type=submit]');
  await expect(page.locator('#settings-form')).toBeVisible();
  await expect(page.locator('#set-require')).toBeDisabled();
  await expect(page.locator('#settings-plan-note')).toContainText('Pro 以上');

  await noHorizontalScroll(page);
  expect(errors).toEqual([]);
});
