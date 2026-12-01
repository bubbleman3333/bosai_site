import { expect, test } from '@playwright/test';
import { ALL_PAGES, LANDINGS } from '../src/site.ts';

const SITE = 'https://bubbleman3333.github.io/bosai_site/noshi/';

test('トップ: title・canonical・OGP・構造化データ・表・地域と宗教の違い（JS なしでも読める）', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('./');
  await expect(page).toHaveTitle(/ご祝儀・香典の相場と書き方/);
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', SITE);
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', `${SITE}og.png`);
  const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((x) => JSON.parse(x));
  expect(ld.map((x) => x['@type'])).toEqual(['WebApplication', 'HowTo', 'FAQPage']);
  for (const q of ld[2].mainEntity) await expect(page.locator('.faq summary', { hasText: q.name })).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('ご祝儀・香典・のし・お返しの便利帳');
  await expect(page.locator('.diff-note')).toContainText('宗教');
  await expect(page.locator('noscript')).toHaveCount(1);
  await ctx.close();
});

test('ランディングは 14〜18 ページ（指定の path がそろう）・title と description は重複しない', () => {
  expect(LANDINGS.length).toBeGreaterThanOrEqual(14);
  expect(LANDINGS.length).toBeLessThanOrEqual(18);
  for (const p of ['goshugi/', 'kouden/', 'kouden-kakikata/', 'kansuuji/', 'omotegaki/', 'noshigami/', 'mizuhiki/', 'uchiiwai/', 'koudengaeshi/', 'otoshidama/', 'shussan-iwai/', 'omimai/', 'nyuugaku-iwai/', 'shinchiku-iwai/', 'senbetsu/'])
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
    await expect(crumbs.getByRole('link', { name: 'Noshi（のし）' })).toHaveAttribute('href', '/bosai_site/noshi/');
    await expect(crumbs.locator('[aria-current=page]')).toHaveText(p.name);
    const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((x) => JSON.parse(x));
    expect(ld.map((x) => x['@type'])).toEqual(['BreadcrumbList', 'HowTo', 'FAQPage']);
    expect(ld[2].mainEntity.length).toBe(p.faq.length);
    await expect(page.locator('.faq-item')).toHaveCount(p.faq.length);
    if (p.table) await expect(page.locator('table.table tbody tr')).toHaveCount(p.table.rows.length);
    await expect(page.locator('#app')).toHaveAttribute('data-tab', p.tab);
    await expect(page.locator('.related a')).toHaveCount(ALL_PAGES.length - 1);
    await expect(page.locator('.diff-note')).toContainText('地域');
    await ctx.close();
  });
}

test('ランディングを JS ありで開くと、そのページのタブと場面で始まる', async ({ page }) => {
  for (const [path, tab, radio] of [
    ['goshugi/', '金額の目安', 'ご祝儀'],
    ['otoshidama/', '金額の目安', 'お年玉'],
    ['omimai/', '金額の目安', 'お見舞い'],
    ['uchiiwai/', 'お返し', '内祝い（結婚・出産・新築など）'],
    ['kaiki-iwai/', 'お返し', '快気祝い（お見舞いのお返し）'],
  ]) {
    await page.goto(path);
    await expect(page.getByRole('tab', { name: new RegExp(`^${tab}`) })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('radio', { name: radio, exact: true })).toBeChecked();
  }
  await page.goto('kouden-kakikata/');
  await expect(page.getByTestId('k-scene')).toHaveValue('kouden');
  await expect(page.getByTestId('daiji')).toHaveText(/^金.+圓也$/);
  await expect(page.getByTestId('religion')).toBeVisible();
  await page.goto('noshigami/');
  await expect(page.getByRole('tab', { name: /^のし紙印刷/ })).toHaveAttribute('aria-selected', 'true');
});

test('sitemap.xml・robots.txt・規約ページ', async ({ request }) => {
  const sm = await (await request.get('sitemap.xml')).text();
  for (const p of ALL_PAGES) expect(sm).toContain(`<loc>${SITE}${p.path}</loc>`);
  expect(sm).toContain(`${SITE}privacy/`);
  const robots = await (await request.get('robots.txt')).text();
  expect(robots).toContain(`Sitemap: ${SITE}sitemap.xml`);
  for (const p of ['terms/', 'privacy/']) expect((await request.get(p)).status()).toBe(200);
});

test('フッター: お問い合わせは環境変数のメール・規約とプライバシー・運営者名は【運営者名】', async ({ page }) => {
  await page.goto('terms/');
  const foot = page.locator('footer.site-footer');
  await expect(foot.getByRole('link', { name: 'お問い合わせ' })).toHaveAttribute('href', /^mailto:contact@example\.com\?subject=/);
  await expect(foot.getByRole('link', { name: '利用規約' })).toHaveAttribute('href', '/bosai_site/noshi/terms/');
  await expect(foot.getByRole('link', { name: 'プライバシーポリシー' })).toHaveAttribute('href', '/bosai_site/noshi/privacy/');
  await expect(foot).toContainText('【運営者名】');
  await expect(page.locator('main')).toContainText('contact@example.com');
});
