import { expect, test } from '@playwright/test';
import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { makeSampleMenu } from './helpers';

const DIST = join(process.cwd(), 'dist'); // E2E は apps/inbound-signs で実行する

test('ビルド後の index.html にメタタグがあり、画像ファイルが存在する', async () => {
  const html = await readFile(join(DIST, 'index.html'), 'utf8');
  for (const s of ['<title>多言語の貼り紙・メニューを無料作成（英語・中国語・韓国語）｜多言語掲示物メーカー</title>', 'name="description"', 'name="theme-color" content="#C8371F"', 'property="og:title"', 'property="og:description"', 'property="og:type"', 'property="og:locale"', 'name="twitter:card" content="summary_large_image"', 'rel="apple-touch-icon"']) {
    expect(html).toContain(s);
  }
  // 既定ビルド（VITE_SITE_URL・VITE_ALLOW_INDEXING なし）は検索に載せず、絶対 URL を出さない
  expect(html).toContain('content="noindex, nofollow"');
  expect(html).not.toContain('rel="canonical"');
  for (const f of ['icon.svg', 'og.png', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'icon-maskable-512.png']) {
    expect((await stat(join(DIST, f))).size, f).toBeGreaterThan(100);
  }
});

test('閲覧ページではタブ名が店名になる', async ({ page }) => {
  const href = await makeSampleMenu(page);
  await page.goto(href);
  await page.reload();
  await expect(page).toHaveTitle(/^Izakaya Sakura/);
});

test('作成画面の下に説明・使い方・FAQ があり、閲覧ページには出ない', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#app')).toHaveAttribute('data-mounted', '');
  await expect(page.getByRole('heading', { name: '使い方' })).toBeVisible();
  await expect(page.locator('#about .faq-item')).toHaveCount(6);
  await page.goto('/#m=broken');
  await expect(page.locator('#about')).toHaveCount(0);
});
