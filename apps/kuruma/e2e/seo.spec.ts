import { expect, test } from '@playwright/test';
import { ALL_PAGES, LANDINGS } from '../src/site.ts';

const SITE = 'https://bubbleman3333.github.io/bosai_site/kuruma/';

test('トップ: title・canonical・OGP・構造化データ・説明（JS なしでも読める）', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('./');
  await expect(page).toHaveTitle(/^ガソリン代・燃費・車の維持費の計算と給油記録｜/);
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', SITE);
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', `${SITE}og.png`);
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', SITE);
  const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((x) => JSON.parse(x));
  expect(ld.map((x) => x['@type'])).toEqual(['WebApplication', 'HowTo', 'FAQPage']);
  for (const q of ld[2].mainEntity) await expect(page.locator('.faq summary', { hasText: q.name })).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('ガソリン代・燃費・車の維持費の計算');
  await expect(page.locator('.related a')).toHaveCount(LANDINGS.length);
  await expect(page.locator('#about')).toContainText('2026 年度（令和 8 年度）時点');
  await ctx.close();
});

test('ランディングは 14〜18 ページで、path と id が重ならない', () => {
  expect(LANDINGS.length).toBeGreaterThanOrEqual(14);
  expect(LANDINGS.length).toBeLessThanOrEqual(18);
  expect(new Set(LANDINGS.map((l) => l.path)).size).toBe(LANDINGS.length);
  expect(new Set(LANDINGS.map((l) => l.title)).size).toBe(LANDINGS.length);
  for (const p of ['gasoline-dai/', 'nenpi/', 'warikan/', '1km-tanka/', 'tsuukin-teate/', 'jidoushazei/', 'kei-jidoushazei/', 'iji-hi/', 'kei-iji-hi/', 'shaken/', 'car-loan/', 'ev-denki-dai/', 'hybrid-hikaku/', 'kyuuyu-kiroku/', 'oil-koukan/']) expect(LANDINGS.map((l) => l.path)).toContain(p);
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
    await expect(crumbs.getByRole('link', { name: 'Kuruma（くるま）' })).toHaveAttribute('href', '/bosai_site/kuruma/');
    await expect(crumbs.locator('[aria-current=page]')).toHaveText(p.name);
    const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((x) => JSON.parse(x));
    expect(ld.map((x) => x['@type'])).toEqual(['BreadcrumbList', 'HowTo', 'FAQPage']);
    expect(ld[0].itemListElement[1].item).toBe(SITE + p.path);
    expect(ld[2].mainEntity.length).toBe(p.faq.length);
    for (const s of p.sections) await expect(page.getByRole('heading', { name: s.h })).toBeVisible();
    await expect(page.locator('table.quick')).toHaveCount(p.tables.length);
    await expect(page.locator('.related a')).toHaveCount(ALL_PAGES.length - 1);
    await ctx.close();
  });
}

test('ランディングを開くと、その画面・場所ですぐ始められる', async ({ page }) => {
  const checks: [string, string, () => Promise<void>][] = [
    ['gasoline-dai/', 'ガソリン代', async () => expect(page.getByTestId('g-km')).toBeInViewport()],
    ['warikan/', 'ガソリン代', async () => expect(page.locator('#warikan')).toBeInViewport()],
    ['1km-tanka/', 'ガソリン代', async () => expect(page.locator('#tanka')).toBeInViewport()],
    ['tsuukin-teate/', 'ガソリン代', async () => expect(page.getByTestId('t-oneway')).toBeInViewport()],
    ['ev-denki-dai/', 'ガソリン代', async () => expect(page.getByTestId('g-denpi')).toBeVisible()],
    ['nenpi/', '給油記録', async () => expect(page.locator('#nenpi-quick')).toBeInViewport()],
    ['kyuuyu-kiroku/', '給油記録', async () => expect(page.getByTestId('f-odo')).toBeVisible()],
    ['jidoushazei/', '税・維持費', async () => expect(page.getByTestId('zei-amount')).toBeVisible()],
    ['kei-jidoushazei/', '税・維持費', async () => expect(page.getByTestId('zei-amount')).toHaveText('10,800円')],
    ['iji-hi/', '税・維持費', async () => expect(page.locator('#iji-total')).toBeInViewport()],
    ['kei-iji-hi/', '税・維持費', async () => expect(page.getByTestId('z-kind')).toHaveValue('kei')],
    ['shaken/', '税・維持費', async () => expect(page.locator('#shaken')).toBeInViewport()],
    ['juuryouzei/', '税・維持費', async () => expect(page.getByTestId('shaken-lines')).toBeVisible()],
    ['car-loan/', '比較・ローン', async () => expect(page.locator('#loan')).toBeInViewport()],
    ['kuruma-hikaku/', '比較・ローン', async () => expect(page.locator('#kuruma-hikaku')).toBeInViewport()],
    ['hybrid-hikaku/', '比較・ローン', async () => expect(page.getByTestId('break-even')).toBeVisible()],
    ['oil-koukan/', '点検・データ', async () => expect(page.locator('#oil')).toBeInViewport()],
  ];
  expect(checks.map((c) => c[0]).sort()).toEqual(LANDINGS.map((l) => l.path).sort());
  for (const [path, tabName, check] of checks) {
    await page.goto(path);
    await expect(page.getByRole('tab', { name: new RegExp(tabName) }), path).toHaveAttribute('aria-selected', 'true');
    await check();
  }
});

test('sitemap.xml・robots.txt・OGP 画像・manifest・アイコン', async ({ request }) => {
  const sm = await (await request.get('sitemap.xml')).text();
  for (const p of [...ALL_PAGES.map((x) => x.path), 'terms/', 'privacy/']) expect(sm).toContain(`<loc>${SITE}${p}</loc>`);
  expect((sm.match(/<url>/g) ?? []).length).toBe(ALL_PAGES.length + 2);
  expect(await (await request.get('robots.txt')).text()).toContain(`Sitemap: ${SITE}sitemap.xml`);
  for (const f of ['og.png', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'favicon.svg', 'sw.js', 'privacy/', 'terms/']) expect((await request.get(f)).status(), f).toBe(200);
  expect((await (await request.get('manifest.webmanifest')).json()).start_url).toBe('./');
});

test('規約・プライバシー: canonical と連絡先（環境変数から）・運営者名はプレースホルダー・免責', async ({ page }) => {
  await page.goto('terms/');
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', `${SITE}terms/`);
  await expect(page.getByRole('link', { name: 'contact@example.com' })).toHaveAttribute('href', /^mailto:contact@example\.com\?subject=/);
  await expect(page.locator('main')).toContainText('【運営者名】');
  await expect(page.locator('main')).toContainText('参考値');
  await page.goto('privacy/');
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', `${SITE}privacy/`);
  await expect(page.locator('main')).toContainText('送信されません');
  const foot = page.locator('footer.site-footer');
  await expect(foot.getByRole('link', { name: 'お問い合わせ' })).toHaveAttribute('href', /^mailto:contact@example\.com/);
  await expect(foot.getByRole('link', { name: 'プライバシーポリシー' })).toHaveAttribute('href', '/bosai_site/kuruma/privacy/');
  await expect(foot).toContainText('【運営者名】');
  await expect(foot).toContainText('免責');
});
