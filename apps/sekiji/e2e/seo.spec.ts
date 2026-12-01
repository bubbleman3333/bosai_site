import { expect, test } from '@playwright/test';
import { ALL_PAGES, LANDINGS } from '../src/site.ts';

const SITE = 'https://bubbleman3333.github.io/bosai_site/sekiji/';

test('トップ: title・canonical・OGP・構造化データ（JS なしでも読める）', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('./');
  await expect(page).toHaveTitle(/席次表・座席表の作成と印刷/);
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', SITE);
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', `${SITE}og.png`);
  const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((x) => JSON.parse(x));
  expect(ld.map((x) => x['@type'])).toEqual(['WebApplication', 'HowTo', 'FAQPage']);
  for (const q of ld[2].mainEntity) await expect(page.locator('.faq summary', { hasText: q.name })).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('席次表・座席表を作って印刷');
  await expect(page.locator('noscript')).toHaveCount(1);
  await ctx.close();
});

test('ランディングは 14〜18 ページ（指定の path がそろう）・title と description は重複しない', () => {
  expect(LANDINGS.length).toBeGreaterThanOrEqual(14);
  expect(LANDINGS.length).toBeLessThanOrEqual(18);
  for (const p of ['sekijihyou/', 'sekijihyou-template/', 'tezukuri/', 'katagaki/', 'kamiza/', 'entaku/', 'takasago/', 'sekifuda/', 'escort-card/', 'shoutai-list/', 'zaseki-hyou/', 'enkai/', 'kaigi/', 'uketsuke-meibo/', 'nijikai/', 'aisatsu-bun/'])
    expect(LANDINGS.map((x) => x.path)).toContain(p);
  expect(new Set(ALL_PAGES.map((p) => p.title)).size).toBe(ALL_PAGES.length);
  expect(new Set(ALL_PAGES.map((p) => p.description)).size).toBe(ALL_PAGES.length);
  for (const p of ALL_PAGES) {
    expect(p.faq.length, p.path).toBeGreaterThanOrEqual(3);
    expect(p.description.length, p.path).toBeLessThan(200);
  }
});

for (const p of LANDINGS) {
  test(`ランディング ${p.path}: canonical・パンくず・FAQ・関連リンク（JS なし）`, async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false });
    const page = await ctx.newPage();
    const res = await page.goto(p.path);
    expect(res!.status()).toBe(200);
    await expect(page).toHaveTitle(p.title);
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', SITE + p.path);
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', SITE + p.path);
    await expect(page.locator('meta[name=description]')).toHaveAttribute('content', p.description);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(p.h1);
    const crumbs = page.getByRole('navigation', { name: 'パンくずリスト' });
    await expect(crumbs.getByRole('link', { name: 'Sekiji（せきじ）' })).toHaveAttribute('href', '/bosai_site/sekiji/');
    await expect(crumbs.locator('[aria-current=page]')).toHaveText(p.name);
    const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((x) => JSON.parse(x));
    expect(ld.map((x) => x['@type'])).toEqual(['BreadcrumbList', 'HowTo', 'FAQPage']);
    expect(ld[2].mainEntity.length).toBe(p.faq.length);
    await expect(page.locator('.faq-item')).toHaveCount(p.faq.length);
    if (p.table) await expect(page.locator('table.table tbody tr')).toHaveCount(p.table.rows.length);
    await expect(page.locator('#app')).toHaveAttribute('data-tab', p.tab);
    await expect(page.locator('.related a')).toHaveCount(ALL_PAGES.length - 1);
    await ctx.close();
  });
}

test('sitemap.xml・robots.txt・規約・プライバシー（運営者名は仮・連絡先はビルド時の値）', async ({ request, page }) => {
  const sm = await (await request.get('sitemap.xml')).text();
  for (const p of ALL_PAGES) expect(sm).toContain(`<loc>${SITE}${p.path}</loc>`);
  expect(sm).toContain(`<loc>${SITE}terms/</loc>`);
  const robots = await (await request.get('robots.txt')).text();
  expect(robots).toContain(`Sitemap: ${SITE}sitemap.xml`);
  for (const path of ['terms/', 'privacy/']) {
    await page.goto(path);
    await expect(page.locator('main')).toContainText('【運営者名】');
    await expect(page.locator('main a[href^="mailto:contact@example.com"]')).toHaveCount(1);
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', SITE + path);
  }
  await page.goto('./');
  await expect(page.locator('.site-footer a', { hasText: 'お問い合わせ' })).toHaveAttribute('href', /^mailto:contact@example\.com\?subject=/);
});
