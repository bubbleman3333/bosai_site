import { expect, test } from '@playwright/test';
import { OP_MAP } from '../src/lib/ops.ts';
import { ALL_PAGES, LANDINGS } from '../src/site.ts';

const SITE = 'https://bubbleman3333.github.io/bosai_site/kawaru/';

test('トップ: title・canonical・OGP・構造化データ・説明（JS なしでも読める）', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('./');
  await expect(page).toHaveTitle(/^文字変換・テキスト整形ツール｜/);
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', SITE);
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', `${SITE}og.png`);
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', SITE);
  const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((x) => JSON.parse(x));
  expect(ld.map((x) => x['@type'])).toEqual(['WebApplication', 'HowTo', 'FAQPage']);
  for (const q of ld[2].mainEntity) await expect(page.locator('.faq summary', { hasText: q.name })).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('文字の変換・整形ツール');
  await expect(page.locator('.related a')).toHaveCount(LANDINGS.length);
  // 文字数を数えたい人は Mojikazoe へ
  await expect(page.locator('#about a[href="/bosai_site/mojikazoe/"]').first()).toBeVisible();
  await ctx.close();
});

test('ランディングは 12〜16 ページで、path が重ならず、最初の変換が存在する', () => {
  expect(LANDINGS.length).toBeGreaterThanOrEqual(12);
  expect(LANDINGS.length).toBeLessThanOrEqual(16);
  expect(new Set(LANDINGS.map((l) => l.path)).size).toBe(LANDINGS.length);
  for (const p of ['zenkaku-hankaku/', 'hiragana-katakana/', 'oomoji-komoji/', 'kaigyou-sakujo/', 'kuuhaku-sakujo/', 'chouhuku-sakujo/', 'narabekae/', 'ikkatsu-chikan/', 'url-encode/', 'base64/', 'mojibake/', 'romaji-henkan/', 'kyuujitai/'])
    expect(LANDINGS.map((l) => l.path)).toContain(p);
  for (const l of LANDINGS) expect(OP_MAP.has(l.init), l.id).toBe(true);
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
    await expect(crumbs.getByRole('link', { name: 'Kawaru（かわる）' })).toHaveAttribute('href', '/bosai_site/kawaru/');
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

test('ランディングを開くと、その変換が選ばれた状態で始まる', async ({ page }) => {
  for (const p of LANDINGS) {
    await page.goto(p.path);
    const step = page.getByTestId('step');
    await expect(step).toHaveCount(1);
    await expect(step).toHaveAttribute('data-op', p.init);
    await page.getByRole('button', { name: '例を入れる' }).click();
    await expect(page.getByTestId('output')).not.toHaveValue('');
  }
});

test('sitemap.xml・robots.txt・規約', async ({ request, page }) => {
  const sm = await (await request.get('sitemap.xml')).text();
  for (const p of ALL_PAGES) expect(sm).toContain(`<loc>${SITE}${p.path}</loc>`);
  expect(sm).toContain(`${SITE}terms/`);
  expect(sm).toContain(`${SITE}privacy/`);
  const robots = await (await request.get('robots.txt')).text();
  expect(robots).toContain(`Sitemap: ${SITE}sitemap.xml`);
  for (const path of ['terms/', 'privacy/']) {
    await page.goto(path);
    await expect(page.locator('main')).toContainText('【運営者名】');
    await expect(page.locator('main a[href^="mailto:contact@example.com"]')).toHaveCount(1);
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', SITE + path);
  }
  await page.goto('./');
  await expect(page.locator('footer a[href^="mailto:contact@example.com"]')).toHaveText('お問い合わせ');
});
