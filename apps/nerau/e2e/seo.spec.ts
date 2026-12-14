import { expect, test } from '@playwright/test';
import { ALL_PAGES, LANDINGS } from '../src/site.ts';
import { open, tab, watchExternal } from './helpers.ts';

const SITE = 'https://bubbleman3333.github.io/bosai_site/nerau/';
const TAB_LABEL: Record<string, string> = { how: '遊び方', weapons: '武器', enemies: '敵', upgrades: '強化', records: '記録' };
const DEVICE_LABEL: Record<string, string> = { mouse: 'キーボードとマウス', gamepad: 'ゲームパッド', touch: 'タッチ（スマホ）' };

test('トップ: title・canonical・OGP・構造化データ・説明（JS なしでも読める）', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('./');
  await expect(page).toHaveTitle(/無料のブラウザ FPS/);
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', SITE);
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', `${SITE}og.jpg`);
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', SITE);
  await expect(page.locator('meta[name=description]')).toHaveAttribute('content', /インストールも登録もいらない/);
  const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((x) => JSON.parse(x));
  expect(ld.map((x) => x['@type'])).toEqual([['VideoGame', 'WebApplication'], 'HowTo', 'FAQPage']);
  for (const q of ld[2].mainEntity) await expect(page.locator('.faq summary', { hasText: q.name })).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('ねらって、よけて、生きのびろ。');
  await expect(page.getByRole('heading', { name: '記録と通信について' })).toBeVisible();
  await expect(page.locator('noscript')).toHaveCount(1);
  await ctx.close();
});

for (const p of LANDINGS) {
  test(`ランディング ${p.path}: canonical・パンくず・FAQ・ガイドのリンク（JS なし）`, async ({ browser }) => {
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
    await expect(crumbs.getByRole('link', { name: 'Nerau（ねらう）' })).toHaveAttribute('href', '/bosai_site/nerau/');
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

test('ランディングを開くと、そのページのタブと操作の種類が選ばれている', async ({ page }) => {
  for (const p of LANDINGS) {
    await open(page, p.path);
    await expect(page.getByRole('tab', { name: TAB_LABEL[p.tab], exact: true })).toHaveAttribute('aria-selected', 'true');
    if (p.device) await expect(page.getByRole('button', { name: DEVICE_LABEL[p.device], exact: true })).toHaveAttribute('aria-pressed', 'true');
  }
});

test('説明のタブ: 武器 4・敵 7・強化 18 が並び、操作の種類を切りかえられる', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'ゲームパッド', exact: true }).click();
  await expect(page.locator('table.keys[data-device="gamepad"]')).toContainText('RT（右トリガー）');
  await tab(page, '武器');
  await expect(page.locator('[data-weapon]')).toHaveCount(4);
  await expect(page.locator('[data-weapon="rail"]')).toContainText('ウェーブ 4 をクリアすると使える');
  await tab(page, '敵');
  await expect(page.locator('[data-enemy]')).toHaveCount(7);
  await tab(page, '強化');
  await expect(page.locator('[data-upgrade]')).toHaveCount(18);
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: '記録', exact: true })).toBeFocused();
  await expect(page.locator('.rec-empty')).toBeVisible();
});

test('sitemap.xml・robots.txt・OGP 画像・manifest・アイコン・画面の例', async ({ request }) => {
  const sm = await (await request.get('sitemap.xml')).text();
  for (const p of [...ALL_PAGES.map((x) => x.path), 'terms/', 'privacy/']) expect(sm).toContain(`<loc>${SITE}${p}</loc>`);
  expect((sm.match(/<url>/g) ?? []).length).toBe(ALL_PAGES.length + 2);
  const robots = await (await request.get('robots.txt')).text();
  expect(robots).toContain(`Sitemap: ${SITE}sitemap.xml`);
  for (const f of ['og.jpg', 'poster.jpg', 'shot-fight.jpg', 'shot-boss.jpg', 'shot-cards.jpg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'favicon.svg', 'sw.js']) expect((await request.get(f)).status(), f).toBe(200);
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
  await expect(page.locator('main')).toContainText('本サービスは、現在アクセス解析ツールを使用していません。');
  const foot = page.locator('footer.site-footer');
  await expect(foot.getByRole('link', { name: 'お問い合わせ' })).toHaveAttribute('href', /^mailto:contact@example\.com/);
  await expect(foot.getByRole('link', { name: '利用規約' })).toHaveAttribute('href', '/bosai_site/nerau/terms/');
  await expect(foot).toContainText('【運営者名】');
});

test('ページを見てまわるだけでは、外部ホストに通信しない', async ({ page }) => {
  const external: string[] = [];
  watchExternal(page, external);
  for (const p of ['./', 'buki/', 'sumaho/', 'terms/', 'privacy/']) await page.goto(p);
  await open(page);
  for (const t of ['武器', '敵', '強化', '記録', '遊び方']) await tab(page, t);
  expect(external).toEqual([]);
});
