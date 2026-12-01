import { expect, test } from '@playwright/test';
import { ALL_PAGES, LANDINGS } from '../src/site.ts';

const SITE = 'https://bubbleman3333.github.io/bosai_site/atena/';
const TABS: Record<string, string> = { list: '住所録', label: '宛名ラベル', envelope: '封筒・はがき', card: '名刺', sender: '差出人' };

test('トップ: title・canonical・OGP・構造化データ・説明（JS なしでも読める）', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('./');
  await expect(page).toHaveTitle(/^宛名ラベル印刷・封筒・はがき・名刺を無料で作成｜/);
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', SITE);
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', `${SITE}og.png`);
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', SITE);
  const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((x) => JSON.parse(x));
  expect(ld.map((x) => x['@type'])).toEqual(['WebApplication', 'HowTo', 'FAQPage']);
  for (const q of ld[2].mainEntity) await expect(page.locator('.faq summary', { hasText: q.name })).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('宛名ラベル・封筒・はがき・名刺の印刷');
  await expect(page.locator('.related a')).toHaveCount(LANDINGS.length);
  await ctx.close();
});

test('ランディングは 14〜18 ページで、path が重ならず、指定の用途を含む', () => {
  expect(LANDINGS.length).toBeGreaterThanOrEqual(14);
  expect(LANDINGS.length).toBeLessThanOrEqual(18);
  expect(new Set(LANDINGS.map((l) => l.path)).size).toBe(LANDINGS.length);
  for (const p of ['label/', 'label-12men/', 'label-24men/', 'fuutou/', 'nagagata3/', 'kakugata2/', 'hagaki-atena/', 'tategaki/', 'meishi/', 'sashidashi/', 'csv/', 'excel/', 'jushoroku/', 'keishou/', 'rengo/'])
    expect(LANDINGS.map((l) => l.path)).toContain(p);
  for (const l of LANDINGS) {
    expect(Object.keys(TABS), l.id).toContain(l.init.split(':')[0]);
    expect(l.title.length, l.id).toBeLessThanOrEqual(60);
    expect(l.description.length, l.id).toBeGreaterThanOrEqual(70);
    expect(l.faq.length, l.id).toBeGreaterThanOrEqual(3);
  }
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
    await expect(crumbs.getByRole('link', { name: 'Atena（あてな）' })).toHaveAttribute('href', '/bosai_site/atena/');
    await expect(crumbs.locator('[aria-current=page]')).toHaveText(p.name);
    const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((x) => JSON.parse(x));
    expect(ld.map((x) => x['@type'])).toEqual(['BreadcrumbList', 'HowTo', 'FAQPage']);
    expect(ld[0].itemListElement[1].item).toBe(SITE + p.path);
    expect(ld[2].mainEntity.length).toBe(p.faq.length);
    for (const s of p.sections) await expect(page.getByRole('heading', { name: s.h, exact: true })).toBeVisible();
    await expect(page.locator('.related a')).toHaveCount(ALL_PAGES.length - 1);
    await ctx.close();
  });
}

test('ランディングを開くと、その用途のタブで始まる', async ({ page }) => {
  for (const p of LANDINGS) {
    await page.goto(p.path);
    await expect(page.getByRole('tab', { name: TABS[p.init.split(':')[0]] }), p.id).toHaveAttribute('aria-selected', 'true');
  }
  await page.goto('kakugata2/');
  await expect(page.getByTestId('env')).toHaveValue('kaku2');
  await page.goto('yougata/');
  await expect(page.getByTestId('env')).toHaveValue('you2');
  await page.goto('label-44men/');
  await expect(page.getByTestId('preset')).toHaveValue('44');
  await page.goto('keishou/');
  await expect(page.locator('.notice')).toContainText('御中');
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

test('ソースにメールアドレスを書いていない（ビルド時の環境変数から入る）', async () => {
  const { readFileSync, readdirSync, statSync } = await import('node:fs');
  const { join } = await import('node:path');
  const root = new URL('..', import.meta.url).pathname;
  const walk = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
  const files = [...walk(join(root, 'src')), join(root, 'index.html'), join(root, 'terms/index.html'), join(root, 'privacy/index.html')];
  for (const f of files) expect(readFileSync(f, 'utf8'), f).not.toMatch(/[\w.+-]+@(?!example\.com)[\w-]+\.[\w.]+/);
});
