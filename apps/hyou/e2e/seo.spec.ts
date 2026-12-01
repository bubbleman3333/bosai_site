import { expect, test } from '@playwright/test';
import { ALL_PAGES, LANDINGS } from '../src/site.ts';

const SITE = 'https://bubbleman3333.github.io/bosai_site/hyou/';
const TABS: Record<string, string> = { cols: '列', rows: '行', clean: '整形', split: '分割・結合', replace: '置換', stats: '集計', multi: '複数の表', recipe: '手順・レシピ', export: '書き出し' };

test('トップ: title・canonical・OGP・構造化データ・説明（JS なしでも読める）', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('./');
  await expect(page).toHaveTitle(/^CSV・Excel 変換と表の整形ツール｜/);
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', SITE);
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', `${SITE}og.png`);
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', SITE);
  const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((x) => JSON.parse(x));
  expect(ld.map((x) => x['@type'])).toEqual(['WebApplication', 'HowTo', 'FAQPage']);
  for (const q of ld[2].mainEntity) await expect(page.locator('.faq summary', { hasText: q.name })).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('CSV・表データの変換と整形');
  await expect(page.locator('.related a')).toHaveCount(LANDINGS.length);
  await ctx.close();
});

test('ランディングは 12〜16 ページで、path が重ならず、指定の用途を含む', () => {
  expect(LANDINGS.length).toBeGreaterThanOrEqual(12);
  expect(LANDINGS.length).toBeLessThanOrEqual(16);
  expect(new Set(LANDINGS.map((l) => l.path)).size).toBe(LANDINGS.length);
  for (const p of ['csv-mojibake/', 'csv-excel/', 'excel-csv/', 'csv-json/', 'markdown-table/', 'csv-ketsugou/', 'chouhuku-sakujo/', 'retsu-narabekae/', 'juusho-bunkatsu/', 'shimei-bunkatsu/', 'vlookup/', 'csv-sabun/', 'sql-insert/'])
    expect(LANDINGS.map((l) => l.path)).toContain(p);
  for (const l of LANDINGS) {
    expect(Object.keys(TABS), l.id).toContain(l.init.split(':')[0]);
    expect(l.title.length, l.id).toBeLessThanOrEqual(60);
    expect(l.description.length, l.id).toBeGreaterThanOrEqual(70);
  }
});

for (const p of LANDINGS) {
  test(`ランディング ${p.path}: canonical・パンくず・FAQ・用途別リンク（JS なし）`, async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false });
    const page = await ctx.newPage();
    const res = await page.goto(p.path);
    expect(res!.status()).toBe(200);
    await expect(page).toHaveTitle(p.title);
    await expect(page.locator('meta[name=description]')).toHaveAttribute('content', p.description);
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', SITE + p.path);
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', SITE + p.path);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(p.h1);
    const crumbs = page.getByRole('navigation', { name: 'パンくずリスト' });
    await expect(crumbs.getByRole('link', { name: 'Hyou（ひょう）' })).toHaveAttribute('href', '/bosai_site/hyou/');
    await expect(crumbs.locator('[aria-current=page]')).toHaveText(p.name);
    const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((x) => JSON.parse(x));
    expect(ld.map((x) => x['@type'])).toEqual(['BreadcrumbList', 'HowTo', 'FAQPage']);
    expect(ld[0].itemListElement[1].item).toBe(SITE + p.path);
    expect(ld[2].mainEntity.length).toBe(p.faq.length);
    for (const s of p.sections) await expect(page.getByRole('heading', { name: s.h })).toBeVisible();
    await expect(page.locator('.related a')).toHaveCount(ALL_PAGES.length - 1);
    await ctx.close();
  });
}

test('ランディングを開くと、その用途のタブで始まり、例のデータで操作できる', async ({ page }) => {
  for (const p of LANDINGS) {
    await page.goto(p.path);
    await page.getByRole('button', { name: '例を入れる' }).click();
    await expect(page.getByTestId('grid'), p.id).toBeVisible();
    await expect(page.getByRole('tab', { name: TABS[p.init.split(':')[0]], exact: true }), p.id).toHaveAttribute('aria-selected', 'true');
  }
});

test('sitemap.xml・robots.txt・規約', async ({ request, page }) => {
  const sm = await (await request.get('sitemap.xml')).text();
  for (const p of ALL_PAGES) expect(sm).toContain(`<loc>${SITE}${p.path}</loc>`);
  expect(sm).toContain(`${SITE}terms/`);
  expect(sm).toContain(`${SITE}privacy/`);
  const robots = await (await request.get('robots.txt')).text();
  expect(robots).toContain(`Sitemap: ${SITE}sitemap.xml`);
  for (const path of ['terms/', 'privacy/']) {
    await page.goto(path);
    await expect(page.locator('main')).toContainText('【運営者名】');
    await expect(page.locator('main a[href^="mailto:contact@example.com"]')).toHaveCount(1);
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', SITE + path);
  }
  await page.goto('./');
  await expect(page.locator('footer a[href^="mailto:contact@example.com"]')).toHaveText('お問い合わせ');
});

test('ソースにメールアドレスを書いていない（ビルド時の環境変数から入る）', async ({ request }) => {
  const html = await (await request.get('./')).text();
  expect(html).toContain('mailto:contact@example.com');
});
