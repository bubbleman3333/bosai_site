import { expect, test } from '@playwright/test';
import { ALL_PAGES, LANDINGS } from '../src/site.ts';
import { watchExternal } from './helpers.ts';

const SITE = 'https://bubbleman3333.github.io/bosai_site/kondate/';

test('トップ: title・canonical・OGP・構造化データ・説明（JS なしでも読める）', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('./');
  await expect(page).toHaveTitle(/^献立・分量換算・買い物リスト｜/);
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', SITE);
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', `${SITE}og.png`);
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', SITE);
  const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((x) => JSON.parse(x));
  expect(ld.map((x) => x['@type'])).toEqual(['WebApplication', 'HowTo', 'FAQPage']);
  for (const q of ld[2].mainEntity) await expect(page.locator('.faq summary', { hasText: q.name })).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('献立づくりと分量換算のツール');
  // レシピの一覧（60 品以上）が静的に読める
  expect(await page.locator('#rl-h + p + .sl-grid li').count()).toBeGreaterThanOrEqual(60);
  await expect(page.locator('.related a')).toHaveCount(LANDINGS.length);
  await ctx.close();
});

test('ランディングは 14〜18 ページで、path と id が重ならない', () => {
  expect(LANDINGS.length).toBeGreaterThanOrEqual(14);
  expect(LANDINGS.length).toBeLessThanOrEqual(18);
  expect(new Set(LANDINGS.map((l) => l.path)).size).toBe(LANDINGS.length);
  expect(new Set(LANDINGS.map((l) => l.id)).size).toBe(LANDINGS.length);
  for (const p of ['oosaji-gram/', 'kosaji-gram/', 'cup-gram/', 'ninzuu-kansan/', 'kata-size/', 'renji-watt/', 'oven/', 'kondate-1shuukan/', 'kondate-jidou/', 'tsukurioki/', 'kaimono-list/', 'shoumi-kigen/', 'satou/', 'shio/', 'shouyu/', 'komugiko/']) expect(LANDINGS.map((l) => l.path)).toContain(p);
  for (const p of LANDINGS) {
    expect(p.description.length, p.id).toBeGreaterThan(60);
    expect(p.description.length, p.id).toBeLessThanOrEqual(160);
    expect(p.faq.length, p.id).toBeGreaterThanOrEqual(3);
  }
});

for (const p of LANDINGS) {
  test(`ランディング ${p.path}: canonical・パンくず・本文・FAQ・用途別リンク（JS なし）`, async ({ browser }) => {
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
    await expect(crumbs.getByRole('link', { name: 'Kondate（こんだて）' })).toHaveAttribute('href', '/bosai_site/kondate/');
    await expect(crumbs.locator('[aria-current=page]')).toHaveText(p.name);
    const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((x) => JSON.parse(x));
    expect(ld.map((x) => x['@type'])).toEqual(['BreadcrumbList', 'HowTo', 'FAQPage']);
    expect(ld[0].itemListElement[1].item).toBe(SITE + p.path);
    expect(ld[2].mainEntity.length).toBe(p.faq.length);
    await expect(page.locator('.faq-item')).toHaveCount(p.faq.length);
    for (const s of p.sections) await expect(page.getByRole('heading', { name: s.h })).toBeVisible();
    await expect(page.locator('#quick-h + .quick-wrap table.quick, #quick-h ~ .quick-wrap table.quick')).toHaveCount(p.tables.length);
    // 表か例（献立・買い物リスト）のどちらかで、JS なしでも中身が読める
    expect((await page.locator('table.quick tbody tr').count()) + (await page.locator('.static-list li').count())).toBeGreaterThanOrEqual(5);
    await expect(page.locator('.related a')).toHaveCount(ALL_PAGES.length - 1);
    await ctx.close();
  });
}

test('ランディングを JS ありで開いても外部への通信は 0 件', async ({ page, context }) => {
  const ext: string[] = [];
  watchExternal(context, ext);
  for (const p of ALL_PAGES) {
    await page.goto(p.path || './');
    await expect(page.locator('#app')).toHaveAttribute('data-mounted', '');
  }
  for (const p of ['terms/', 'privacy/']) await page.goto(p);
  expect(ext).toEqual([]);
});

test('食品の安全に関わるページには注意書きがある', async ({ page }) => {
  await page.goto('tsukurioki/');
  await expect(page.locator('.seo .caution').first()).toContainText('安全を保証するものではありません');
  await page.goto('shoumi-kigen/');
  await expect(page.locator('.seo .caution').first()).toContainText('目安');
  await page.goto('oosaji-gram/');
  await expect(page.locator('.seo')).toContainText('独自にまとめた');
  await expect(page.locator('.seo table.quick')).toHaveCount(9);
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
  await page.goto('privacy/');
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', `${SITE}privacy/`);
  await expect(page.locator('main')).toContainText('送信されません');
  const foot = page.locator('footer.site-footer');
  await expect(foot.getByRole('link', { name: 'お問い合わせ' })).toHaveAttribute('href', /^mailto:contact@example\.com/);
  await expect(foot.getByRole('link', { name: 'プライバシーポリシー' })).toHaveAttribute('href', '/bosai_site/kondate/privacy/');
  await expect(foot).toContainText('【運営者名】');
});

test('ソースにメールアドレスを書いていない', async () => {
  const { execSync } = await import('node:child_process');
  const out = execSync("grep -rEn '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[a-z]{2,}' src index.html terms privacy public || true", { cwd: process.cwd() }).toString();
  expect(out.split('\n').filter((l) => l)).toEqual([]);
});
