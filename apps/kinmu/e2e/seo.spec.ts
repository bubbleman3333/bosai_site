import { expect, test } from '@playwright/test';
import { ALL_PAGES, LANDINGS } from '../src/site.ts';
import { TABS } from '../src/components/ui.tsx';
import { open, watchExternal } from './helpers.ts';

const SITE = 'https://bubbleman3333.github.io/bosai_site/kinmu/';

test('トップ: title・canonical・OGP・構造化データ・説明（JS なしでも読める）', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('./');
  await expect(page).toHaveTitle(/シフト表・勤務表の作成/);
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', SITE);
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', `${SITE}og.png`);
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', SITE);
  await expect(page.locator('meta[name=description]')).toHaveAttribute('content', /登録不要/);
  const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((x) => JSON.parse(x));
  expect(ld.map((x) => x['@type'])).toEqual(['WebApplication', 'HowTo', 'FAQPage']);
  for (const q of ld[2].mainEntity) await expect(page.locator('.faq summary', { hasText: q.name })).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('シフト表・勤務表を、自動で作って、すぐ印刷。');
  await expect(page.getByRole('heading', { name: '入力内容の扱いと祝日の出典' })).toBeVisible();
  await expect(page.locator('#about')).toContainText('内閣府「国民の祝日について」');
  await expect(page.locator('noscript')).toHaveCount(1);
  await ctx.close();
});

test('ランディングは 14〜18 ページ', () => {
  expect(LANDINGS.length).toBeGreaterThanOrEqual(14);
  expect(LANDINGS.length).toBeLessThanOrEqual(18);
  for (const p of ['jidou/', 'template/', 'kaigo/', 'inshoku/', 'convenience/', 'clinic/', 'arubaito/', 'kibou-kyuu/', 'shukei/', 'insatsu/', 'excel/', 'yakin/', 'shuukan/', 'getsukan/'])
    expect(LANDINGS.map((x) => x.path)).toContain(p);
  expect(new Set(ALL_PAGES.map((p) => p.title)).size).toBe(ALL_PAGES.length);
  expect(new Set(ALL_PAGES.map((p) => p.description)).size).toBe(ALL_PAGES.length);
});

for (const p of LANDINGS) {
  test(`ランディング ${p.path}: canonical・パンくず・FAQ・用途別リンク（JS なし）`, async ({ browser }) => {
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
    await expect(crumbs.getByRole('link', { name: 'Kinmu（きんむ）' })).toHaveAttribute('href', '/bosai_site/kinmu/');
    await expect(crumbs.locator('[aria-current=page]')).toHaveText(p.name);
    const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((x) => JSON.parse(x));
    expect(ld.map((x) => x['@type'])).toEqual(['BreadcrumbList', 'HowTo', 'FAQPage']);
    expect(ld[0].itemListElement[1].item).toBe(SITE + p.path);
    expect(ld[2].mainEntity.length).toBe(p.faq.length);
    for (const s of p.sections) await expect(page.getByRole('heading', { name: s.h })).toBeVisible();
    await expect(page.locator('.related a')).toHaveCount(ALL_PAGES.length - 1);
    await expect(page.locator('#app')).toHaveAttribute('data-tab', p.tab);
    await ctx.close();
  });
}

test('ランディングを開くと、そのページのタブ・表示・テンプレートになる（外部通信 0 件）', async ({ page, context }) => {
  test.setTimeout(90_000);
  const external: string[] = [];
  watchExternal(context, external);
  for (const p of LANDINGS) {
    await open(page, p.path);
    const label = TABS.find((t) => t.id === p.tab)!.label;
    await expect(page.getByRole('tab', { name: label, exact: true })).toHaveAttribute('aria-selected', 'true');
    if (p.view === 'week') await expect(page.getByRole('radio', { name: '週間' })).toHaveAttribute('aria-checked', 'true');
  }
  // はじめての人には、ページのテンプレートで表を用意する
  await open(page, 'convenience/');
  await page.getByRole('tab', { name: '勤務パターン' }).click();
  await expect(page.locator('.pattern').first().getByLabel('名前')).toHaveValue('朝');
  expect(external).toEqual([]);
});

test('sitemap.xml と robots.txt', async ({ request }) => {
  const sm = await (await request.get('sitemap.xml')).text();
  for (const p of ALL_PAGES) expect(sm).toContain(`<loc>${SITE}${p.path}</loc>`);
  expect(sm).toContain(`<loc>${SITE}terms/</loc>`);
  const robots = await (await request.get('robots.txt')).text();
  expect(robots).toContain(`Sitemap: ${SITE}sitemap.xml`);
});

test('フッター: お問い合わせ（ビルド時のメール）・規約・ポリシー。運営者名はプレースホルダー', async ({ page }) => {
  await page.goto('./');
  const foot = page.locator('footer.site-footer');
  await expect(foot.getByRole('link', { name: 'お問い合わせ' })).toHaveAttribute('href', /^mailto:contact@example\.com\?subject=/);
  await expect(foot.getByRole('link', { name: '利用規約' })).toHaveAttribute('href', '/bosai_site/kinmu/terms/');
  await expect(foot.getByRole('link', { name: 'プライバシーポリシー' })).toHaveAttribute('href', '/bosai_site/kinmu/privacy/');
  await expect(foot).toContainText('【運営者名】');
  await page.goto('terms/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('利用規約');
  await expect(page.locator('main')).toContainText('contact@example.com');
  await page.goto('privacy/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('プライバシーポリシー');
});
