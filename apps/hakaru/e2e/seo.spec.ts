import { expect, test } from '@playwright/test';
import { ALL_PAGES, LANDINGS } from '../src/site.ts';

const SITE = 'https://bubbleman3333.github.io/bosai_site/hakaru/';

test('トップ: title・canonical・OGP・構造化データ・説明・早見表（JS なしでも読める）', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('./');
  await expect(page).toHaveTitle(/単位換算ツール/);
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', SITE);
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', `${SITE}og.png`);
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', SITE);
  const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((x) => JSON.parse(x));
  expect(ld.map((x) => x['@type'])).toEqual(['WebApplication', 'HowTo', 'FAQPage']);
  for (const q of ld[2].mainEntity) await expect(page.locator('.faq summary', { hasText: q.name })).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('単位もサイズも、入れた瞬間に換算。');
  await expect(page.locator('table.quick')).toContainText('2.54 cm');
  await expect(page.locator('#about')).toContainText('目安');
  await ctx.close();
});

for (const p of LANDINGS) {
  test(`ランディング ${p.path}: canonical・パンくず・早見表・FAQ・用途別リンク（JS なし）`, async ({ browser }) => {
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
    await expect(crumbs.getByRole('link', { name: 'Hakaru（はかる）' })).toHaveAttribute('href', '/bosai_site/hakaru/');
    await expect(crumbs.locator('[aria-current=page]')).toHaveText(p.name);
    const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((x) => JSON.parse(x));
    expect(ld.map((x) => x['@type'])).toEqual(['BreadcrumbList', 'HowTo', 'FAQPage']);
    expect(ld[0].itemListElement[1].item).toBe(SITE + p.path);
    expect(ld[2].mainEntity.length).toBe(p.faq.length);
    for (const s of p.sections) await expect(page.getByRole('heading', { name: s.h })).toBeVisible();
    // 早見表（ビルド時にアプリと同じ計算で作る）
    await expect(page.locator('table.quick')).toHaveCount(p.tables.length);
    for (const t of p.tables) await expect(page.locator('table.quick caption', { hasText: t.caption }).first()).toBeVisible();
    await expect(page.locator('.related a')).toHaveCount(ALL_PAGES.length - 1);
    await ctx.close();
  });
}

test('ランディングを開くと、その換算が最初から出ている', async ({ page }) => {
  const checks: [string, string, () => Promise<void>][] = [
    ['tsubo-heibei/', '単位換算', async () => expect(page.getByTestId('conv-b')).toHaveValue('99.17355372')],
    ['jo-heibei/', '不動産', async () => expect(page.locator('#jo-m2')).toHaveValue('9.2928')],
    ['inch-cm/', '単位換算', async () => expect(page.getByTestId('conv-b')).toHaveValue('2.54')],
    ['feet-cm/', '単位換算', async () => expect(page.getByTestId('conv-b')).toHaveValue('182.88')],
    ['mile-km/', '単位換算', async () => expect(page.getByTestId('conv-b')).toHaveValue('1.609344')],
    ['pound-kg/', '単位換算', async () => expect(page.getByTestId('conv-b')).toHaveValue('0.45359237')],
    ['ounce-gram/', '単位換算', async () => expect(page.getByTestId('conv-b')).toHaveValue('28.349523125')],
    ['kashi-sesshi/', '単位換算', async () => expect(page.getByTestId('conv-b')).toHaveValue('176.6666667')],
    ['cup-ml/', '単位換算', async () => expect(page.getByTestId('conv-b')).toHaveValue('236.5882365')],
    ['gb-mb/', '単位換算', async () => expect(page.getByTestId('conv-b')).toHaveValue('1,000')],
    ['nenpi/', '単位換算', async () => expect(page.getByTestId('conv-b')).toHaveValue('12.75431122')],
    ['oosaji-gram/', '料理', async () => expect(page.getByTestId('cook-result').locator('[data-measure=g]')).toContainText('9')],
    ['kutsu-size/', 'サイズ', async () => expect(page.getByTestId('size-result').locator('[data-col=jp] dd')).toHaveText('27')],
    ['fuku-size/', 'サイズ', async () => expect(page.getByTestId('size-result').locator('[data-col=eu] dd')).toHaveText('38')],
    ['ring-size/', 'サイズ', async () => expect(page.getByTestId('size-result').locator('[data-col=us] dd')).toHaveText('5')],
    ['tsubo-tanka/', '不動産', async () => expect(page.getByTestId('price-out')).toContainText('302,500')],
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

test('規約・プライバシー: canonical と連絡先（環境変数から）・運営者名はプレースホルダー', async ({ page }) => {
  await page.goto('terms/');
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', `${SITE}terms/`);
  await expect(page.getByRole('link', { name: 'contact@example.com' })).toHaveAttribute('href', /^mailto:contact@example\.com\?subject=/);
  await expect(page.locator('main')).toContainText('【運営者名】');
  await expect(page.locator('main')).toContainText('目安');
  await page.goto('privacy/');
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', `${SITE}privacy/`);
  await expect(page.locator('main')).toContainText('送信されません');
  const foot = page.locator('footer.site-footer');
  await expect(foot.getByRole('link', { name: 'お問い合わせ' })).toHaveAttribute('href', /^mailto:contact@example\.com/);
  await expect(foot.getByRole('link', { name: 'プライバシーポリシー' })).toHaveAttribute('href', '/bosai_site/hakaru/privacy/');
  await expect(foot).toContainText('【運営者名】');
});
