import { expect, test } from '@playwright/test';
import { ALL_PAGES, LANDINGS } from '../src/site.ts';

const SITE = 'https://bubbleman3333.github.io/bosai_site/koyomi/';
const REQUIRED = ['2027/', '2027-a4/', '2027-nenkan/', '2027-gekkan/', '2026/', '2028/', 'rokuyou/', 'shukujitsu-2027/', 'kakikomi/', 'takujou/', 'techou-refill/', 'gomi-calendar/', 'shuukan/', 'getsuyou-hajimari/', 'wareki/', 'a3/'];

test('トップ: title・canonical・OGP・構造化データ・祝日一覧（JS なしでも読める）', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('./');
  await expect(page).toHaveTitle(/カレンダー 2027 無料 印刷/);
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', SITE);
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', `${SITE}og.png`);
  const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((x) => JSON.parse(x));
  expect(ld.map((x) => x['@type'])).toEqual(['WebApplication', 'HowTo', 'FAQPage']);
  await expect(page.getByRole('heading', { name: /2027 年（令和9年）の祝日・休日一覧（17 日）/ })).toBeVisible();
  await expect(page.locator('a[href*="cao.go.jp"]')).toHaveCount(1);
  await expect(page.locator('noscript')).toHaveCount(1);
  await ctx.close();
});

test('ランディングは 14〜18 ページ・指定の path がそろう・title と description は重複しない', () => {
  expect(LANDINGS.length).toBeGreaterThanOrEqual(14);
  expect(LANDINGS.length).toBeLessThanOrEqual(18);
  for (const p of REQUIRED) expect(LANDINGS.map((x) => x.path)).toContain(p);
  expect(new Set(ALL_PAGES.map((p) => p.title)).size).toBe(ALL_PAGES.length);
  expect(new Set(ALL_PAGES.map((p) => p.description)).size).toBe(ALL_PAGES.length);
  for (const p of ALL_PAGES) {
    expect(p.faq.length, p.path).toBeGreaterThanOrEqual(3);
    expect(p.extras.length, p.path).toBeGreaterThan(0);
    expect(p.description.length, p.path).toBeLessThan(200);
  }
});

for (const p of LANDINGS) {
  test(`ランディング ${p.path}: canonical・パンくず・FAQ・一覧・関連リンク（JS なし）`, async ({ browser }) => {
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
    await expect(crumbs.getByRole('link', { name: 'Koyomi（こよみ）' })).toHaveAttribute('href', '/bosai_site/koyomi/');
    await expect(crumbs.locator('[aria-current=page]')).toHaveText(p.name);
    const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((x) => JSON.parse(x));
    expect(ld.map((x) => x['@type'])).toEqual(['BreadcrumbList', 'HowTo', 'FAQPage']);
    expect(ld[0].itemListElement[1].item).toBe(SITE + p.path);
    expect(ld[2].mainEntity.length).toBe(p.faq.length);
    await expect(page.locator('.faq-item')).toHaveCount(p.faq.length);
    await expect(page.locator('.related a')).toHaveCount(ALL_PAGES.length - 1);
    await expect(page.locator('#about table.list').first()).toBeVisible();
    expect(JSON.parse((await page.locator('#app').getAttribute('data-preset'))!)).toEqual(p.preset);
    await ctx.close();
  });
}

test('2027 年の祝日ページ: 17 日すべてと振替休日・連休がテキストで載る', async ({ page }) => {
  await page.goto('shukujitsu-2027/');
  const rows = page.locator('#hol-h + table tbody tr');
  await expect(rows).toHaveCount(17);
  await expect(rows.nth(5)).toHaveText(/3月22日（月）\s*振替休日/);
  await expect(page.locator('#renkyu-h + table')).toContainText('5月1日（土）〜5月5日（水）');
});

test('2028 年のページ: 春分・秋分が推定であることを明記', async ({ page }) => {
  await page.goto('2028/');
  await expect(page.locator('#hol-h ~ .note')).toContainText('推定');
});

test('六曜のページ: 月ごとの大安の日が載る（2027 年 2 月 7 日は旧正月で先勝）', async ({ page }) => {
  await page.goto('rokuyou/');
  await expect(page.locator('#rok-h ~ .table-scroll tbody tr')).toHaveCount(12);
});

test('sitemap.xml と robots.txt', async ({ request }) => {
  const sm = await (await request.get('sitemap.xml')).text();
  for (const p of ALL_PAGES) expect(sm).toContain(`<loc>${SITE}${p.path}</loc>`);
  expect(sm).toContain(`${SITE}terms/`);
  const robots = await (await request.get('robots.txt')).text();
  expect(robots).toContain(`Sitemap: ${SITE}sitemap.xml`);
});

test('フッター: お問い合わせは VITE_CONTACT_EMAIL の mailto、規約・プライバシー、運営者名は【運営者名】', async ({ page }) => {
  await page.goto('terms/');
  await expect(page.locator('.site-footer a', { hasText: 'お問い合わせ' })).toHaveAttribute('href', /^mailto:contact@example\.com/);
  await expect(page.locator('.site-footer')).toContainText('【運営者名】');
  await expect(page.locator('main')).toContainText('contact@example.com');
  await page.goto('privacy/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('プライバシーポリシー');
});
