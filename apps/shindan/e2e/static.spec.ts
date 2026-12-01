import { test, expect, SITE } from './helpers';

// E2E は scripts/serve-dist.mjs（静的ファイルだけを返すサーバー。404.html があれば 404 で返す）で動いている

test('静的配信: 未知のパスは 404 ステータスで NotFound、実ファイルのあるページは 200', async ({ page, request }) => {
  const nf = await page.goto('/no/such/page/');
  expect(nf?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('ページが見つかりません');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
  for (const p of ['/', '/t/go-say/', '/types/', '/pair/go-say_buy-dig/', '/about/', '/terms/', '/privacy/', '/robots.txt', '/sitemap.xml', '/_headers', '/stats.json']) {
    expect((await request.get(p)).status(), p).toBe(200);
  }
  expect((await request.get('/t/unknown-id/')).status()).toBe(404);
});

test('robots.txt と sitemap.xml', async ({ request }) => {
  const robots = await (await request.get('/robots.txt')).text();
  expect(robots).toContain(`Sitemap: ${SITE}/sitemap.xml`);
  expect(robots).toContain('Disallow: /*?og=');
  const xml = await (await request.get('/sitemap.xml')).text();
  expect(xml).toContain(`<loc>${SITE}/t/go-say/</loc>`);
  expect(xml).toContain(`<loc>${SITE}/types/</loc>`);
  expect(xml).not.toContain('/pair/');
});

test('構造化データ（トップ: WebSite、タイプ: Article）', async ({ page }) => {
  await page.goto('/');
  const top = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!);
  expect(top['@type']).toBe('WebSite');
  await page.goto('/t/dig-buy/');
  const art = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!);
  expect(art['@type']).toBe('Article');
  expect(art.url).toBe(`${SITE}/t/dig-buy/`);
});

test('JS なしでも本文が読める（タイプ・図鑑・トップ）と、タイプ同士がリンクでつながる', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('/t/dig-say/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('深夜の考察コウモリ');
  await expect(page.getByRole('heading', { name: 'あるある' })).toBeVisible();
  await expect(page.locator('.aruaru li')).toHaveCount(5);
  await expect(page.getByRole('heading', { name: '相性のいいタイプ' })).toBeVisible();
  // 自分以外の 11 タイプ＋相性の 2 つ＋図鑑
  await expect(page.locator('a[href*="/t/"]')).toHaveCount(13);
  await expect(page.locator('a[href$="/types/"]')).toHaveCount(1);
  await page.goto('/types/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('いきもの図鑑');
  await expect(page.locator('.zukan-list a')).toHaveCount(12);
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('推し活いきもの診断');
  await expect(page.locator('a[href*="/t/"]')).toHaveCount(12);
  await page.goto('/en/t/dig-say/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Midnight Theory Bat');
  await ctx.close();
});
