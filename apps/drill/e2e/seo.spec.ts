import { expect, test } from '@playwright/test';
import { topicById } from '../src/gen/topics.ts';
import { ALL_PAGES, LANDINGS } from '../src/site.ts';
import { open } from './helpers.ts';

const SITE = 'https://bubbleman3333.github.io/bosai_site/drill/';

test('トップ: title・canonical・OGP・構造化データ・説明（JS なしでも読める）', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('./');
  await expect(page).toHaveTitle(/計算プリント無料作成/);
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', SITE);
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', `${SITE}og.png`);
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', SITE);
  await expect(page.locator('meta[name=description]')).toHaveAttribute('content', /登録不要/);
  const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((x) => JSON.parse(x));
  expect(ld.map((x) => x['@type'])).toEqual(['WebApplication', 'HowTo', 'FAQPage']);
  for (const q of ld[2].mainEntity) await expect(page.locator('.faq summary', { hasText: q.name })).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('計算ドリル・学習プリントを、無料でつくって印刷。');
  await expect(page.locator('noscript')).toHaveCount(1);
  await ctx.close();
});

test('ランディングは 14〜18 ページ（種類別と学年別）', () => {
  expect(LANDINGS.length).toBeGreaterThanOrEqual(14);
  expect(LANDINGS.length).toBeLessThanOrEqual(18);
  for (const p of ['tashizan/', 'hikizan/', 'kuku/', 'kakezan/', 'warizan/', 'hissan/', 'bunsuu/', 'shousuu/', 'tokei/', 'okane/', 'kanji-masu/', '1nensei/', '2nensei/', '3nensei/']) expect(LANDINGS.map((x) => x.path)).toContain(p);
  expect(new Set(LANDINGS.map((x) => x.title)).size).toBe(LANDINGS.length);
  expect(new Set(LANDINGS.map((x) => x.description)).size).toBe(LANDINGS.length);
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
    await expect(crumbs.getByRole('link', { name: 'Drill（どりる）' })).toHaveAttribute('href', '/bosai_site/drill/');
    await expect(crumbs.locator('[aria-current=page]')).toHaveText(p.name);
    const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((x) => JSON.parse(x));
    expect(ld.map((x) => x['@type'])).toEqual(['BreadcrumbList', 'HowTo', 'FAQPage']);
    expect(ld[0].itemListElement[1].item).toBe(SITE + p.path);
    expect(ld[2].mainEntity.length).toBe(p.faq.length);
    for (const s of p.sections) await expect(page.getByRole('heading', { name: s.h })).toBeVisible();
    await expect(page.locator('.related a')).toHaveCount(ALL_PAGES.length - 1);
    await expect(page.locator('#app')).toHaveAttribute('data-topic', p.topic);
    await ctx.close();
  });
}

test('ランディングを開くと、そのページの単元とレベルが選ばれている', async ({ page }) => {
  test.setTimeout(90_000);
  for (const p of LANDINGS) {
    await open(page, p.path);
    await expect(page.getByRole('tab', { name: topicById(p.topic).short, exact: true }), p.path).toHaveAttribute('aria-selected', 'true');
    if (p.level) await expect(page.locator(`.levels [data-level="${p.level}"]`).first(), p.path).toHaveAttribute('aria-checked', 'true');
    if (p.grade) await expect(page.getByRole('heading', { name: `${p.grade}年生のおすすめ` })).toBeVisible();
    if (p.layout === 'hissan') await expect(page.locator('.preview [data-testid=hissan]').first()).toBeVisible();
  }
});

test('学年のページ: おすすめから選ぶと単元が切り替わる', async ({ page }) => {
  await open(page, '2nensei/');
  const picks = page.locator('.grade-picks');
  await picks.getByRole('button', { name: /時計.*5分きざみ/ }).click();
  await expect(page.getByRole('tab', { name: '時計', exact: true })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.preview [data-testid=problem-sheet] svg.clock').first()).toBeVisible();
  await expect(page.getByLabel('学年でしぼる')).toHaveValue('2');
});

test('sitemap.xml・robots.txt・OGP 画像・manifest・アイコン', async ({ request }) => {
  const sm = await (await request.get('sitemap.xml')).text();
  for (const p of [...ALL_PAGES.map((x) => x.path), 'terms/', 'privacy/']) expect(sm).toContain(`<loc>${SITE}${p}</loc>`);
  expect((sm.match(/<url>/g) ?? []).length).toBe(ALL_PAGES.length + 2);
  const robots = await (await request.get('robots.txt')).text();
  expect(robots).toContain(`Sitemap: ${SITE}sitemap.xml`);
  for (const f of ['og.png', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'favicon.svg', 'sw.js']) expect((await request.get(f)).status(), f).toBe(200);
  const manifest = await (await request.get('manifest.webmanifest')).json();
  expect(manifest.start_url).toBe('./');
});

test('規約・プライバシー: canonical と連絡先（環境変数から）・運営者名はプレースホルダー', async ({ page }) => {
  await page.goto('terms/');
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', `${SITE}terms/`);
  await expect(page.getByRole('link', { name: 'contact@example.com' })).toHaveAttribute('href', /^mailto:contact@example\.com\?subject=/);
  await expect(page.locator('main')).toContainText('【運営者名】');
  await page.goto('privacy/');
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', `${SITE}privacy/`);
  await expect(page.locator('main')).toContainText('送信されません');
  await expect(page.locator('.site-footer').getByRole('link', { name: 'お問い合わせ' })).toHaveAttribute('href', /^mailto:contact@example\.com/);
});
