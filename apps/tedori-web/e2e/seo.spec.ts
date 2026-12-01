import { existsSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { ALL_PAGES, LANDINGS } from '../src/site.ts';
import { watchExternal } from './helpers.ts';

const SITE = 'https://bubbleman3333.github.io/bosai_site/tedori/';

test('トップ: title・canonical・OGP・構造化データ・説明（JS なしでも読める）', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('./');
  await expect(page).toHaveTitle(/フリマ手数料・利益計算ツール/);
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', SITE);
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', `${SITE}og.png`);
  const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((x) => JSON.parse(x));
  expect(ld.map((x) => x['@type'])).toEqual(['WebApplication', 'HowTo', 'FAQPage']);
  for (const q of ld[2].mainEntity) await expect(page.locator('.faq summary', { hasText: q.name })).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('フリマの手取りと利益を、出品前に一瞬で。');
  await expect(page.locator('#about')).toContainText('非公式');
  await expect(page.locator('#about')).toContainText('2026 年 11 月時点');
  await expect(page.locator('footer')).toContainText('公式ツールではありません');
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
    await expect(crumbs.getByRole('link', { name: 'Tedori（てどり）' })).toHaveAttribute('href', '/bosai_site/tedori/');
    await expect(crumbs.locator('[aria-current=page]')).toHaveText(p.name);
    const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((x) => JSON.parse(x));
    expect(ld.map((x) => x['@type'])).toEqual(['BreadcrumbList', 'HowTo', 'FAQPage']);
    expect(ld[2].mainEntity.length).toBe(p.faq.length);
    for (const s of p.sections) await expect(page.getByRole('heading', { name: s.h })).toBeVisible();
    await expect(page.locator('.related a')).toHaveCount(ALL_PAGES.length - 1);
    await expect(page.locator('#app')).toHaveAttribute('data-view', p.view);
    await ctx.close();
  });
}

test('ランディングで、そのタブ・出品先が最初に開く', async ({ page }) => {
  for (const p of LANDINGS) {
    await page.goto(p.path);
    const name = { calc: /手数料・利益/, reverse: /逆算/, shipping: /送料/, nesage: /値下げ/, batch: /まとめて/ }[p.view]!;
    await expect(page.getByRole('tab', { name }), p.path).toHaveAttribute('aria-selected', 'true');
    if (p.pf && p.view === 'calc') await expect(page.getByRole('radio', { name: new RegExp(p.pf === 'yahoo' ? 'Yahoo' : p.pf === 'rakuma' ? 'ラクマ' : 'メルカリ') }).first()).toBeChecked();
  }
});

test('sitemap.xml・robots.txt・OGP 画像・manifest・アイコン・拡張のポリシーと URL がぶつからない', async ({ request }) => {
  const sm = await (await request.get('sitemap.xml')).text();
  for (const p of [...ALL_PAGES.map((x) => x.path), 'terms/', 'privacy/']) expect(sm).toContain(`<loc>${SITE}${p}</loc>`);
  expect((sm.match(/<url>/g) ?? []).length).toBe(ALL_PAGES.length + 2);
  expect(await (await request.get('robots.txt')).text()).toContain(`Sitemap: ${SITE}sitemap.xml`);
  for (const f of ['og.png', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'favicon.svg', 'sw.js', 'privacy/', 'terms/']) expect((await request.get(f)).status(), f).toBe(200);
  expect((await (await request.get('manifest.webmanifest')).json()).start_url).toBe('./');
  // Chrome 拡張のプライバシーポリシー（/tedori/privacy.html）は別に置かれるので、dist に同名ファイルを作らない
  expect(existsSync('dist/privacy.html')).toBe(false);
});

test('規約・プライバシー: canonical と連絡先（環境変数から）・運営者名はプレースホルダー・非公式', async ({ page }) => {
  await page.goto('terms/');
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', `${SITE}terms/`);
  await expect(page.getByRole('link', { name: 'contact@example.com' })).toHaveAttribute('href', /^mailto:contact@example\.com\?subject=/);
  await expect(page.locator('main')).toContainText('【運営者名】');
  await expect(page.locator('main')).toContainText('非公式');
  await page.goto('privacy/');
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', `${SITE}privacy/`);
  await expect(page.locator('main')).toContainText('送信されません');
  const foot = page.locator('footer.site-footer');
  await expect(foot.getByRole('link', { name: 'お問い合わせ' })).toHaveAttribute('href', /^mailto:contact@example\.com/);
  await expect(foot.getByRole('link', { name: 'プライバシーポリシー' })).toHaveAttribute('href', '/bosai_site/tedori/privacy/');
});

test('既定では外部ホストに通信しない（広告オフ・全ページ・全タブ）', async ({ page }) => {
  const external: string[] = [];
  watchExternal(page, external);
  for (const p of ALL_PAGES) await page.goto(p.path);
  await page.goto('terms/');
  await page.goto('./');
  await page.getByLabel('販売価格').fill('3000');
  for (const t of ['逆算', '送料', '値下げ', 'まとめて', '履歴', '設定']) await page.getByRole('tab', { name: new RegExp(t) }).click();
  expect(external).toEqual([]);
  await expect(page.locator('.ad-slot')).toHaveCount(0);
});
