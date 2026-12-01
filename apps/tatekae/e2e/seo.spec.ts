import { expect, test } from '@playwright/test';

const SITE = 'https://bubbleman3333.github.io/bosai_site/tatekae/';

test('トップ: canonical・OGP・FAQ の構造化データ・説明セクション（JS なしでも読める）', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('./');
  await expect(page).toHaveTitle(/割り勘・立替の精算/);
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', SITE);
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', `${SITE}og.png`);
  await expect(page.locator('meta[name=description]')).toHaveAttribute('content', /割り勘/);
  const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
  const types = ld.map((x) => JSON.parse(x)['@type']);
  expect(types).toEqual(['WebApplication', 'FAQPage']);
  const faq = JSON.parse(ld[1]);
  expect(faq.mainEntity.length).toBeGreaterThanOrEqual(6);
  // 構造化データの質問は画面にも出ている
  for (const q of faq.mainEntity) await expect(page.locator('.faq summary', { hasText: q.name })).toHaveCount(1);
  await expect(page.getByRole('heading', { name: '使い方（4 ステップ）' })).toBeVisible();
  await expect(page.locator('noscript')).toHaveCount(1);
  await ctx.close();
});

test('sitemap.xml・robots.txt・OGP 画像・manifest・アイコンが配信される', async ({ request }) => {
  const sm = await (await request.get('sitemap.xml')).text();
  expect(sm).toContain(`<loc>${SITE}</loc>`);
  expect(sm).toContain(`<loc>${SITE}terms/</loc>`);
  expect(sm).toContain(`<loc>${SITE}privacy/</loc>`);
  const robots = await (await request.get('robots.txt')).text();
  expect(robots).toContain(`Sitemap: ${SITE}sitemap.xml`);
  for (const f of ['og.png', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'favicon.svg', 'sw.js']) {
    expect((await request.get(f)).status(), f).toBe(200);
  }
  const manifest = await (await request.get('manifest.webmanifest')).json();
  expect(manifest.start_url).toBe('./');
});

test('規約ページの canonical', async ({ page }) => {
  await page.goto('terms/');
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', `${SITE}terms/`);
  await page.goto('privacy/');
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', `${SITE}privacy/`);
});

test('既定では外部ホストに通信しない（広告オフ）', async ({ page }) => {
  const external: string[] = [];
  page.on('request', (r) => {
    if (!r.url().startsWith('http://localhost')) external.push(r.url());
  });
  await page.goto('./');
  await page.getByRole('button', { name: 'サンプル（台湾旅行）で試してみる' }).click();
  await expect(page.locator('.transfer').first()).toBeVisible();
  expect(external).toEqual([]);
  await expect(page.locator('.ad-slot')).toHaveCount(0);
});
