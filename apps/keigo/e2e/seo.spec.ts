import { expect, test } from '@playwright/test';
import { ALL_PAGES, LANDINGS } from '../src/site.ts';

const SITE = 'https://bubbleman3333.github.io/bosai_site/keigo/';

test('トップ: title・canonical・OGP・構造化データ・表・例文（JS なしでも読める）', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('./');
  await expect(page).toHaveTitle(/敬語の言い換えとビジネスメールの文例/);
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', SITE);
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', `${SITE}og.png`);
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', SITE);
  const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((x) => JSON.parse(x));
  expect(ld.map((x) => x['@type'])).toEqual(['WebApplication', 'HowTo', 'FAQPage']);
  for (const q of ld[2].mainEntity) await expect(page.locator('.faq summary', { hasText: q.name })).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('敬語の言い換えと、ビジネスメールの文例を、すぐに。');
  await expect(page.getByRole('heading', { name: '例文', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'ポイントと出典' })).toBeVisible();
  await expect(page.locator('.sources')).toContainText('敬語の指針');
  await expect(page.locator('table.table tbody tr').first()).toContainText('おっしゃる');
  await expect(page.locator('noscript')).toHaveCount(1);
  await ctx.close();
});

test('ランディングは 12〜16 ページ（指定の path がそろう）・title と description は重複しない', () => {
  expect(LANDINGS.length).toBeGreaterThanOrEqual(12);
  expect(LANDINGS.length).toBeLessThanOrEqual(16);
  for (const p of ['iikae/', 'nijuu-keigo/', 'business-mail/', 'orei-mail/', 'owabi-mail/', 'saisoku-mail/', 'irai-mail/', 'kotowari-mail/', 'cushion-kotoba/', 'musubi/', 'jikou-aisatsu/', 'ryoukai-shoushi/', 'shinshakaijin/'])
    expect(LANDINGS.map((x) => x.path)).toContain(p);
  expect(new Set(ALL_PAGES.map((p) => p.title)).size).toBe(ALL_PAGES.length);
  expect(new Set(ALL_PAGES.map((p) => p.description)).size).toBe(ALL_PAGES.length);
  for (const p of ALL_PAGES) {
    expect(p.sources.length, p.path).toBeGreaterThan(0);
    expect(p.points.length, p.path).toBeGreaterThan(0);
    expect(p.faq.length, p.path).toBeGreaterThanOrEqual(3);
    expect(p.description.length, p.path).toBeLessThan(200);
  }
});

for (const p of LANDINGS) {
  test(`ランディング ${p.path}: canonical・パンくず・FAQ・例文・関連リンク（JS なし）`, async ({ browser }) => {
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
    await expect(crumbs.getByRole('link', { name: 'Keigo（けいご）' })).toHaveAttribute('href', '/bosai_site/keigo/');
    await expect(crumbs.locator('[aria-current=page]')).toHaveText(p.name);
    const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((x) => JSON.parse(x));
    expect(ld.map((x) => x['@type'])).toEqual(['BreadcrumbList', 'HowTo', 'FAQPage']);
    expect(ld[0].itemListElement[1].item).toBe(SITE + p.path);
    expect(ld[2].mainEntity.length).toBe(p.faq.length);
    await expect(page.locator('.faq-item')).toHaveCount(p.faq.length);
    await expect(page.locator('.sample')).toHaveCount(p.samples.length);
    if (p.table) await expect(page.locator('table.table tbody tr')).toHaveCount(p.table.rows.length);
    await expect(page.locator('#app')).toHaveAttribute('data-tab', p.tab);
    await expect(page.locator('.related a')).toHaveCount(ALL_PAGES.length - 1);
    await ctx.close();
  });
}

test('ランディングを JS ありで開くと、そのページのタブと分類・目的・検索語で始まる', async ({ page }) => {
  for (const [path, tab, check] of [
    ['sonkei-kenjou/', '言い換え辞書', '動詞の敬語'],
    ['nijuu-keigo/', '言い換え辞書', '間違い'],
    ['shinshakaijin/', '言い換え辞書', '呼び方'],
    ['saisoku-mail/', 'メール文例', '催促'],
    ['kotowari-mail/', 'メール文例', 'お断り'],
    ['nittei-mail/', 'メール文例', '日程調整'],
  ]) {
    await page.goto(path);
    await expect(page.getByRole('tab', { name: new RegExp(`^${tab}`) })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('radio', { name: check, exact: true })).toBeChecked();
  }
  await page.goto('ryoukai-shoushi/');
  await expect(page.getByTestId('jisho-q')).toHaveValue('了解');
  await expect(page.getByTestId('entries').locator('> li').first()).toContainText('承知しました');
});

test('sitemap.xml・robots.txt・404 にならない規約ページ', async ({ request }) => {
  const sm = await (await request.get('sitemap.xml')).text();
  for (const p of ALL_PAGES) expect(sm).toContain(`<loc>${SITE}${p.path}</loc>`);
  expect(sm).toContain(`${SITE}terms/`);
  const robots = await (await request.get('robots.txt')).text();
  expect(robots).toContain(`Sitemap: ${SITE}sitemap.xml`);
  for (const p of ['terms/', 'privacy/']) expect((await request.get(p)).status()).toBe(200);
});

test('フッター: お問い合わせは環境変数のメール・規約とプライバシー・運営者名は【運営者名】', async ({ page }) => {
  await page.goto('terms/');
  const foot = page.locator('footer.site-footer');
  await expect(foot.getByRole('link', { name: 'お問い合わせ' })).toHaveAttribute('href', /^mailto:contact@example\.com\?subject=/);
  await expect(foot.getByRole('link', { name: '利用規約' })).toHaveAttribute('href', '/bosai_site/keigo/terms/');
  await expect(foot.getByRole('link', { name: 'プライバシーポリシー' })).toHaveAttribute('href', '/bosai_site/keigo/privacy/');
  await expect(foot).toContainText('【運営者名】');
  await expect(page.locator('main')).toContainText('contact@example.com');
  await expect(page.locator('main')).toContainText('Keigo（けいご）');
});
