import { expect, test } from '@playwright/test';
import { ALL_PAGES, LANDINGS } from '../src/site.ts';
import { NOW, watchExternal } from './helpers.ts';

const SITE = 'https://bubbleman3333.github.io/bosai_site/hiroba/';

test('トップ: title・canonical・OGP・構造化データ・説明（JS なしでも読める）', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('./');
  await expect(page).toHaveTitle(/日程調整・出欠確認ツール/);
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', SITE);
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', `${SITE}og.png`);
  await expect(page.locator('meta[name=description]')).toHaveAttribute('content', /登録なし/);
  const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((x) => JSON.parse(x));
  expect(ld.map((x) => x['@type'])).toEqual(['WebApplication', 'HowTo', 'FAQPage']);
  for (const q of ld[2].mainEntity) await expect(page.locator('.faq summary', { hasText: q.name })).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('日程調整と出欠、登録なしでまとめて。');
  await expect(page.getByRole('heading', { name: '回答の集め方（サーバーなし）' })).toBeVisible();
  await expect(page.locator('noscript')).toHaveCount(1);
  await ctx.close();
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
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(p.h1);
    const crumbs = page.getByRole('navigation', { name: 'パンくずリスト' });
    await expect(crumbs.getByRole('link', { name: 'Hiroba（ひろば）' })).toHaveAttribute('href', '/bosai_site/hiroba/');
    await expect(crumbs.locator('[aria-current=page]')).toHaveText(p.name);
    const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((x) => JSON.parse(x));
    expect(ld.map((x) => x['@type'])).toEqual(['BreadcrumbList', 'HowTo', 'FAQPage']);
    expect(ld[0].itemListElement[1].item).toBe(SITE + p.path);
    expect(ld[2].mainEntity.length).toBe(p.faq.length);
    for (const s of p.sections) await expect(page.getByRole('heading', { name: s.h })).toBeVisible();
    // ほかのランディングへのリンク（自分以外すべて）
    await expect(page.locator('.related a')).toHaveCount(ALL_PAGES.length - 1);
    await expect(page.locator('#app')).toHaveAttribute('data-tpl', p.tpl!);
    await ctx.close();
  });
}

test('ランディングでもアプリが動き、説明はホームだけに出る', async ({ page }) => {
  await page.clock.setFixedTime(NOW);
  await page.goto('kaigi/');
  await expect(page.getByRole('heading', { name: 'イベントを作る' })).toBeVisible();
  await expect(page.locator('#about')).toBeVisible();
  await page.getByRole('button', { name: '＋ イベントを作る' }).click();
  await expect(page.locator('#about')).toBeHidden();
  await expect(page.locator('.hero')).toBeHidden();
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
  await expect(page.locator('main')).toContainText('サーバーへ送られません');
  // フッター
  const foot = page.locator('footer.site-footer');
  await expect(foot.getByRole('link', { name: 'お問い合わせ' })).toHaveAttribute('href', /^mailto:contact@example\.com/);
  await expect(foot.getByRole('link', { name: '利用規約' })).toHaveAttribute('href', '/bosai_site/hiroba/terms/');
});

test('既定では外部ホストに通信しない（広告オフ）', async ({ page }) => {
  const external: string[] = [];
  watchExternal(page, external);
  for (const p of ['./', 'nomikai/', 'terms/']) await page.goto(p);
  await page.goto('./');
  await page.getByRole('button', { name: 'サンプルで試す' }).click();
  for (const t of ['共有', '取り込み', '集計', '参加者', '決定']) await page.getByRole('tab', { name: new RegExp(t) }).click();
  expect(external).toEqual([]);
  await expect(page.locator('.ad-slot')).toHaveCount(0);
});
