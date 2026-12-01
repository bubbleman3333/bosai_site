import { expect, test } from '@playwright/test';
import { ALL_PAGES, LANDINGS } from '../src/site.ts';

const SITE = 'https://bubbleman3333.github.io/bosai_site/petto/';

test('トップ: title・canonical・OGP・構造化データ・説明（JS なしでも読める）', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('./');
  await expect(page).toHaveTitle(/^犬・猫の年齢換算/);
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', SITE);
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', `${SITE}og.png`);
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', SITE);
  const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((x) => JSON.parse(x));
  expect(ld.map((x) => x['@type'])).toEqual(['WebApplication', 'HowTo', 'FAQPage']);
  for (const q of ld[2].mainEntity) await expect(page.locator('.faq summary', { hasText: q.name })).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('犬・猫の年齢換算・ごはんの量・お世話の記録');
  await expect(page.locator('#about')).toContainText('獣医師に相談');
  await expect(page.locator('.related a')).toHaveCount(LANDINGS.length);
  await ctx.close();
});

test('ランディングは 14〜18 ページで、path と id が重ならない', () => {
  expect(LANDINGS.length).toBeGreaterThanOrEqual(14);
  expect(LANDINGS.length).toBeLessThanOrEqual(18);
  expect(new Set(LANDINGS.map((l) => l.path)).size).toBe(LANDINGS.length);
  for (const p of ['inu-nenrei/', 'neko-nenrei/', 'kogata-ken/', 'oogata-ken/', 'inu-gohan-ryou/', 'neko-gohan-ryou/', 'inu-calorie/', 'neko-calorie/', 'oyatsu/', 'taijuu-kiroku/', 'vaccine/', 'filaria/', 'petto-hiyou/', 'maigo-chirashi/', 'azukeru/', 'senior/']) expect(LANDINGS.map((l) => l.path)).toContain(p);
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
    await expect(crumbs.getByRole('link', { name: 'Petto（ぺっと）' })).toHaveAttribute('href', '/bosai_site/petto/');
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
    ['inu-nenrei/', '年齢', async () => expect(page.getByTestId('age-sp').locator('input[value=dog]')).toBeChecked()],
    ['neko-nenrei/', '年齢', async () => expect(page.getByTestId('age-sp').locator('input[value=cat]')).toBeChecked()],
    ['kogata-ken/', '年齢', async () => expect(page.getByTestId('age-size').locator('input[value=small]')).toBeChecked()],
    ['oogata-ken/', '年齢', async () => expect(page.getByTestId('age-size').locator('input[value=large]')).toBeChecked()],
    ['senior/', '年齢', async () => expect(page.locator('#stage')).toBeInViewport()],
    ['inu-gohan-ryou/', 'ごはん', async () => expect(page.getByTestId('food-factor')).toHaveValue('dogNeutered')],
    ['neko-gohan-ryou/', 'ごはん', async () => expect(page.getByTestId('food-factor')).toHaveValue('catNeutered')],
    ['inu-calorie/', 'ごはん', async () => expect(page.locator('#energy')).toBeInViewport()],
    ['neko-calorie/', 'ごはん', async () => expect(page.locator('#energy')).toBeInViewport()],
    ['oyatsu/', 'ごはん', async () => expect(page.locator('#treat')).toBeInViewport()],
    ['taijuu-kiroku/', '記録', async () => expect(page.getByRole('button', { name: '＋ ペットを登録する' })).toBeVisible()],
    ['osewa-kiroku/', 'ホーム', async () => expect(page.getByTestId('welcome-add')).toBeVisible()],
    ['vaccine/', '予定', async () => expect(page.locator('#vaccine')).toBeInViewport()],
    ['filaria/', '予定', async () => expect(page.locator('#filaria')).toBeInViewport()],
    ['petto-hiyou/', 'もっと', async () => expect(page.locator('#sim')).toBeVisible()],
    ['maigo-chirashi/', 'もっと', async () => expect(page.locator('#flyer')).toBeVisible()],
    ['azukeru/', 'もっと', async () => expect(page.locator('#sheet')).toBeVisible()],
  ];
  expect(checks.map((c) => c[0]).sort()).toEqual(LANDINGS.map((l) => l.path).sort());
  for (const [path, tabName, check] of checks) {
    await page.goto(path);
    await expect(page.getByRole('tab', { name: tabName, exact: true }), path).toHaveAttribute('aria-selected', 'true');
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
  await expect(page.locator('main')).toContainText('獣医師');
  await page.goto('privacy/');
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', `${SITE}privacy/`);
  await expect(page.locator('main')).toContainText('送信されません');
  const foot = page.locator('footer.site-footer');
  await expect(foot.getByRole('link', { name: 'お問い合わせ' })).toHaveAttribute('href', /^mailto:contact@example\.com/);
  await expect(foot.getByRole('link', { name: 'プライバシーポリシー' })).toHaveAttribute('href', '/bosai_site/petto/privacy/');
  await expect(foot).toContainText('【運営者名】');
});
