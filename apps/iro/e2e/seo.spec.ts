import { expect, test } from '@playwright/test';
import { ALL_PAGES, LANDINGS, WAIRO_PAGES } from '../src/site.ts';
import { TOOL_LABEL } from '../src/lib/state.ts';
import { WAIRO } from '../src/data/wairo.ts';
import { makePng, open, watchExternal } from './helpers.ts';

const SITE = 'https://bubbleman3333.github.io/bosai_site/iro/';

test('トップ: title・canonical・OGP・構造化データ・説明（JS なしでも読める）', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('./');
  await expect(page).toHaveTitle(/カラーコード変換・配色・コントラストチェック/);
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', SITE);
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', `${SITE}og.png`);
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', SITE);
  const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((x) => JSON.parse(x));
  expect(ld.map((x) => x['@type'])).toEqual(['WebApplication', 'HowTo', 'FAQPage']);
  for (const q of ld[2].mainEntity) await expect(page.locator('.faq summary', { hasText: q.name })).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('カラーコードと配色、ぜんぶここで。');
  await expect(page.locator('.related-wairo a')).toHaveCount(WAIRO_PAGES.length);
  await ctx.close();
});

test('ランディングは 10〜14 ページ、和色の個別ページは 20〜30', () => {
  expect(LANDINGS.length).toBeGreaterThanOrEqual(10);
  expect(LANDINGS.length).toBeLessThanOrEqual(14);
  for (const p of ['color-code/', 'rgb-hex/', 'haishoku/', 'contrast/', 'wairo/', 'shikimihon/', 'gazou-iro-chushutsu/', 'gradation/', 'shikikaku/', 'cmyk/']) expect(LANDINGS.map((x) => x.path)).toContain(p);
  expect(WAIRO_PAGES.length).toBeGreaterThanOrEqual(20);
  expect(WAIRO_PAGES.length).toBeLessThanOrEqual(30);
  expect(new Set(ALL_PAGES.map((p) => p.title)).size).toBe(ALL_PAGES.length);
  expect(new Set(ALL_PAGES.map((p) => p.description)).size).toBe(ALL_PAGES.length);
});

for (const p of [...LANDINGS, WAIRO_PAGES[0], WAIRO_PAGES[WAIRO_PAGES.length - 1]]) {
  test(`${p.path}: canonical・パンくず・FAQ・用途別リンク（JS なし）`, async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false });
    const page = await ctx.newPage();
    const res = await page.goto(p.path);
    expect(res!.status()).toBe(200);
    await expect(page).toHaveTitle(p.title);
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', SITE + p.path);
    await expect(page.locator('meta[name=description]')).toHaveAttribute('content', p.description);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(p.h1);
    const crumbs = page.getByRole('navigation', { name: 'パンくずリスト' });
    await expect(crumbs.getByRole('link', { name: 'Iro（いろ）' })).toHaveAttribute('href', '/bosai_site/iro/');
    await expect(crumbs.locator('[aria-current=page]')).toHaveText(p.name);
    const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((x) => JSON.parse(x));
    expect(ld.map((x) => x['@type'])).toEqual(['BreadcrumbList', 'HowTo', 'FAQPage']);
    expect(ld[0].itemListElement.at(-1).item).toBe(SITE + p.path);
    expect(ld[2].mainEntity.length).toBe(p.faq.length);
    for (const s of p.sections) await expect(page.getByRole('heading', { name: s.h })).toBeVisible();
    await expect(page.locator('.related:not(.related-wairo) a')).toHaveCount(p.kind === 'wairo' ? LANDINGS.length + 1 : LANDINGS.length);
    await expect(page.locator('#app')).toHaveAttribute('data-tool', p.tool);
    if (p.kind === 'wairo') {
      await expect(crumbs.getByRole('link', { name: '和色一覧' })).toHaveAttribute('href', '/bosai_site/iro/wairo/');
      await expect(page.locator('.val-tbl')).toContainText(p.color!);
      await expect(page.locator('#app')).toHaveAttribute('data-color', p.color!);
    }
    await ctx.close();
  });
}

test('和色一覧のページに全色の表（JS なし）、個別ページへのリンク', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('wairo/');
  await expect(page.locator('.color-tbl tbody tr')).toHaveCount(WAIRO.length);
  await expect(page.locator('.color-tbl a')).toHaveCount(WAIRO_PAGES.length);
  await page.goto('web-iro/');
  await expect(page.locator('.color-tbl tbody tr')).toHaveCount(148);
  await ctx.close();
});

test('ランディングを開くと、そのページのタブが選ばれている', async ({ page }) => {
  for (const p of LANDINGS) {
    await open(page, p.path);
    await expect(page.getByRole('tab', { name: TOOL_LABEL[p.tool], exact: true }), p.path).toHaveAttribute('aria-selected', 'true');
  }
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
  await expect(page.locator('main')).toContainText('サーバーへ送られません');
  const foot = page.locator('footer.site-footer');
  await expect(foot.getByRole('link', { name: 'お問い合わせ' })).toHaveAttribute('href', /^mailto:contact@example\.com/);
  await expect(foot.getByRole('link', { name: '利用規約' })).toHaveAttribute('href', '/bosai_site/iro/terms/');
  await expect(foot).toContainText('【運営者名】');
});

test('既定では外部ホストに通信しない（広告オフ）。全タブ・画像の読み込みを使っても 0 件', async ({ page }) => {
  const external: string[] = [];
  watchExternal(page, external);
  for (const p of ['./', 'wairo/', 'wairo/aiiro/', 'contrast/', 'terms/', 'privacy/']) await page.goto(p);
  await open(page);
  for (const t of ['変換', '配色', 'グラデーション', 'コントラスト', '色覚', '色見本', '画像から', '出力']) await page.getByRole('tab', { name: t, exact: true }).click();
  await page.getByRole('tab', { name: '画像から' }).click();
  const png = await makePng(page, [['#ff0000', 1]]);
  await page.locator('input[type=file]').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: png });
  await expect(page.locator('.ext-list li')).toHaveCount(1);
  await page.getByRole('button', { name: '共有 URL' }).click();
  await page.keyboard.press('Escape');
  expect(external).toEqual([]);
  await expect(page.locator('.ad-slot')).toHaveCount(0);
});
