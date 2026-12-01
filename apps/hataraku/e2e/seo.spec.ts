import { expect, test } from '@playwright/test';
import { ALL_PAGES, LANDINGS } from '../src/site.ts';

const SITE = 'https://bubbleman3333.github.io/bosai_site/hataraku/';

test('トップ: title・canonical・OGP・構造化データ・説明（JS なしでも読める）', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('./');
  await expect(page).toHaveTitle(/^残業代・有給休暇・勤務時間の計算｜/);
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', SITE);
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', `${SITE}og.png`);
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', SITE);
  const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((x) => JSON.parse(x));
  expect(ld.map((x) => x['@type'])).toEqual(['WebApplication', 'HowTo', 'FAQPage']);
  for (const q of ld[2].mainEntity) await expect(page.locator('.faq summary', { hasText: q.name })).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('残業代・有給休暇・勤務時間の計算');
  await expect(page.locator('.related a')).toHaveCount(LANDINGS.length);
  await expect(page.locator('#about')).toContainText('厚生労働省');
  await ctx.close();
});

test('ランディングは 14〜18 ページで、path と id が重ならない', () => {
  expect(LANDINGS.length).toBeGreaterThanOrEqual(14);
  expect(LANDINGS.length).toBeLessThanOrEqual(18);
  expect(new Set(LANDINGS.map((l) => l.path)).size).toBe(LANDINGS.length);
  expect(new Set(LANDINGS.map((l) => l.title)).size).toBe(LANDINGS.length);
  for (const p of ['zangyou-dai/', 'zangyou-dai-gekkyuu/', 'shinya-teate/', 'kyuujitsu-teate/', '60jikan/', 'jikyuu-kansan/', 'kinmu-jikan/', 'timecard/', 'yakin/', 'yuukyuu-fuyo/', 'yuukyuu-part/', 'yuukyuu-zan/', 'yuukyuu-5nichi/', '36kyoutei/', 'marume/', 'kyuukei/']) expect(LANDINGS.map((l) => l.path)).toContain(p);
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
    await expect(crumbs.getByRole('link', { name: 'Hataraku（はたらく）' })).toHaveAttribute('href', '/bosai_site/hataraku/');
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
    ['zangyou-dai/', '残業代', async () => expect(page.locator('#zangyou-calc')).toBeInViewport()],
    ['zangyou-dai-gekkyuu/', '残業代', async () => expect(page.getByTestId('w-salary')).toBeInViewport()],
    ['shinya-teate/', '残業代', async () => expect(page.getByTestId('z-night')).toBeVisible()],
    ['kyuujitsu-teate/', '残業代', async () => expect(page.getByTestId('z-hol')).toBeVisible()],
    ['60jikan/', '残業代', async () => expect(page.locator('[data-line=ot60] td').last()).not.toHaveText('0円')],
    ['jikyuu-kansan/', '換算', async () => expect(page.getByTestId('c-amount')).toBeInViewport()],
    ['saitei-chingin/', '換算', async () => expect(page.locator('#saitei')).toBeInViewport()],
    ['kinmu-jikan/', '勤務', async () => expect(page.getByTestId('d-start')).toBeInViewport()],
    ['timecard/', '勤務', async () => expect(page.locator('#timecard')).toBeInViewport()],
    ['yakin/', '勤務', async () => expect(page.getByTestId('d-night')).toHaveText('6:00')],
    ['marume/', '勤務', async () => expect(page.getByTestId('r-round')).toBeInViewport()],
    ['kyuukei/', '勤務', async () => expect(page.getByTestId('d-brk')).toBeInViewport()],
    ['36kyoutei/', '換算', async () => expect(page.locator('#jougen')).toBeInViewport()],
    ['yuukyuu-fuyo/', '有給', async () => expect(page.getByTestId('l-hire')).toBeInViewport()],
    ['yuukyuu-part/', '有給', async () => expect(page.getByTestId('l-kubun')).toContainText('週 3 日')],
    ['yuukyuu-zan/', '有給', async () => expect(page.locator('#zan')).toBeInViewport()],
    ['yuukyuu-5nichi/', '有給', async () => expect(page.locator('#gonichi')).toBeInViewport()],
    ['kyuuyo-meisai/', '明細', async () => expect(page.locator('#meisai')).toBeInViewport()],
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
  await expect(foot.getByRole('link', { name: 'プライバシーポリシー' })).toHaveAttribute('href', '/bosai_site/hataraku/privacy/');
  await expect(foot).toContainText('【運営者名】');
  await expect(foot).toContainText('免責');
});
