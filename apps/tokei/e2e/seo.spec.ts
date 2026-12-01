import { expect, test } from '@playwright/test';
import { ALL_PAGES, LANDINGS } from '../src/site.ts';

const SITE = 'https://bubbleman3333.github.io/bosai_site/tokei/';

test('トップ: title・canonical・OGP・構造化データ・説明（JS なしでも読める）', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('./');
  await expect(page).toHaveTitle(/^タイマー｜/);
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', SITE);
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', `${SITE}og.png`);
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', SITE);
  const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((x) => JSON.parse(x));
  expect(ld.map((x) => x['@type'])).toEqual(['WebApplication', 'HowTo', 'FAQPage']);
  for (const q of ld[2].mainEntity) await expect(page.locator('.faq summary', { hasText: q.name })).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('タイマー・ストップウォッチ・時計');
  await expect(page.locator('#about')).toContainText('時間がずれないしくみ');
  await expect(page.locator('.related a')).toHaveCount(LANDINGS.length);
  await ctx.close();
});

test('ランディングは 12〜16 ページで、path と id が重ならない', () => {
  expect(LANDINGS.length).toBeGreaterThanOrEqual(12);
  expect(LANDINGS.length).toBeLessThanOrEqual(16);
  expect(new Set(LANDINGS.map((l) => l.path)).size).toBe(LANDINGS.length);
  for (const p of ['timer/', '3pun/', '5fun/', '10pun/', 'stopwatch/', 'kitchen/', 'interval/', 'presentation/', 'jikan-gire/', 'world-clock/', 'jihou/']) expect(LANDINGS.map((l) => l.path)).toContain(p);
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
    await expect(crumbs.getByRole('link', { name: 'Tokei（とけい）' })).toHaveAttribute('href', '/bosai_site/tokei/');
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

test('ランディングを開くと、その画面・設定ですぐ始められる', async ({ page }) => {
  const timer = (path: string, time: string, name: string) =>
    [
      path,
      'タイマー',
      async () => {
        const c = page.getByTestId('timer-card').first();
        await expect(c.getByTestId('timer-time')).toHaveText(time);
        await expect(c.getByRole('heading')).toHaveText(name);
        await expect(c.getByTestId('timer-toggle')).toBeFocused();
      },
    ] as const;
  const checks: (readonly [string, string, () => Promise<void>])[] = [
    ['timer/', 'タイマー', async () => expect(page.getByTestId('presets')).toBeVisible()],
    timer('1pun/', '01:00', '1分タイマー'),
    timer('3pun/', '03:00', '3分タイマー'),
    timer('5fun/', '05:00', '5分タイマー'),
    timer('10pun/', '10:00', '10分タイマー'),
    timer('30pun/', '30:00', '30分タイマー'),
    ['kitchen/', 'タイマー', async () => expect(page.locator('#new-name')).toBeVisible()],
    ['countdown/', 'タイマー', async () => expect(page.locator('#until')).toBeVisible()],
    ['stopwatch/', 'ストップウォッチ', async () => expect(page.getByTestId('sw-time')).toHaveText('00:00.00')],
    ['interval/', 'インターバル', async () => expect(page.getByRole('radio', { name: /タバタ式/ })).toHaveAttribute('aria-checked', 'true')],
    ['pomodoro/', 'インターバル', async () => expect(page.getByRole('radio', { name: /ポモドーロ/ })).toHaveAttribute('aria-checked', 'true')],
    ['presentation/', 'プレゼン', async () => expect(page.getByTestId('pres-time')).toHaveText('10:00')],
    ['jikan-gire/', 'プレゼン', async () => {
      await expect(page.getByTestId('pres-time')).toHaveText('50:00');
      await expect(page.getByTestId('pres-display')).toHaveClass(/scheme-board/);
    }],
    ['clock/', '時計', async () => expect(page.getByTestId('big-clock')).toBeVisible()],
    ['world-clock/', '時計', async () => expect(page.getByTestId('world')).toBeInViewport()],
    ['jihou/', '時計', async () => expect(page.getByTestId('chime-every')).toBeInViewport()],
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
  await expect(page.locator('main')).toContainText('端末の時計');
  await page.goto('privacy/');
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', `${SITE}privacy/`);
  await expect(page.locator('main')).toContainText('送信されません');
  const foot = page.locator('footer.site-footer');
  await expect(foot.getByRole('link', { name: 'お問い合わせ' })).toHaveAttribute('href', /^mailto:contact@example\.com/);
  await expect(foot.getByRole('link', { name: 'プライバシーポリシー' })).toHaveAttribute('href', '/bosai_site/tokei/privacy/');
  await expect(foot).toContainText('【運営者名】');
});
