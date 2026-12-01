import { expect, test } from '@playwright/test';
import { ALL_PAGES, LANDINGS } from '../src/site.ts';

const SITE = 'https://bubbleman3333.github.io/bosai_site/mochimono/';

test('トップ: title・canonical・OGP・構造化データ・説明（JS なしでも読める）', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('./');
  await expect(page).toHaveTitle(/^持ち物チェックリスト｜/);
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', SITE);
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', `${SITE}og.png`);
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', SITE);
  const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((x) => JSON.parse(x));
  expect(ld.map((x) => x['@type'])).toEqual(['WebApplication', 'HowTo', 'FAQPage']);
  for (const q of ld[2].mainEntity) await expect(page.locator('.faq summary', { hasText: q.name })).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('持ち物・やることのチェックリスト');
  await expect(page.locator('.tpl-list li')).toHaveCount(12);
  await expect(page.locator('.related a')).toHaveCount(LANDINGS.length);
  await ctx.close();
});

test('ランディングは 12〜16 ページで、path と id が重ならない', () => {
  expect(LANDINGS.length).toBeGreaterThanOrEqual(12);
  expect(LANDINGS.length).toBeLessThanOrEqual(16);
  expect(new Set(LANDINGS.map((l) => l.path)).size).toBe(LANDINGS.length);
  for (const p of ['ryokou/', 'kaigai-ryokou/', 'shucchou/', 'camp/', 'onsen/', 'shussan-nyuin/', 'hikkoshi/', 'oosouji/', 'bousai/', 'nyugaku/', 'shukatsu/', 'kodomo-ryokou/']) expect(LANDINGS.map((l) => l.path)).toContain(p);
});

for (const p of LANDINGS) {
  test(`ランディング ${p.path}: canonical・パンくず・リスト本文・FAQ・用途別リンク（JS なし）`, async ({ browser }) => {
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
    await expect(crumbs.getByRole('link', { name: 'Mochimono（もちもの）' })).toHaveAttribute('href', '/bosai_site/mochimono/');
    await expect(crumbs.locator('[aria-current=page]')).toHaveText(p.name);
    const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((x) => JSON.parse(x));
    expect(ld.map((x) => x['@type'])).toEqual(['BreadcrumbList', 'HowTo', 'FAQPage']);
    expect(ld[0].itemListElement[1].item).toBe(SITE + p.path);
    expect(ld[2].mainEntity.length).toBe(p.faq.length);
    // リストの本文が静的に読める
    expect(await page.locator('.static-list ul.sl li').count()).toBeGreaterThanOrEqual(10);
    for (const s of p.sections) await expect(page.getByRole('heading', { name: s.h })).toBeVisible();
    await expect(page.locator('table.quick')).toHaveCount(p.tables.length);
    await expect(page.locator('.related a')).toHaveCount(ALL_PAGES.length - 1);
    await ctx.close();
  });
}

test('公的な情報の分野は出典のリンク（官公庁）と注意書きがある', async ({ page }) => {
  for (const [path, re] of [['bousai/', /kantei\.go\.jp/], ['hikkoshi/', /soumu\.go\.jp/], ['shussan-nyuin/', /mhlw\.go\.jp/], ['kaigai-ryokou/', /mofa\.go\.jp/]] as const) {
    await page.goto(path);
    const hrefs = await page.locator('.static-list .sources a').evaluateAll((a) => a.map((x) => x.getAttribute('href')));
    expect(hrefs.some((h) => re.test(h ?? '')), path).toBe(true);
  }
  await page.goto('shussan-nyuin/');
  await expect(page.locator('.static-list .caution')).toContainText('医師・助産師に相談');
  await page.goto('bousai/');
  await expect(page.locator('table.quick')).toContainText('84L');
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
  await expect(page.locator('main')).toContainText('共有 URL');
  await page.goto('privacy/');
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', `${SITE}privacy/`);
  await expect(page.locator('main')).toContainText('送信されません');
  const foot = page.locator('footer.site-footer');
  await expect(foot.getByRole('link', { name: 'お問い合わせ' })).toHaveAttribute('href', /^mailto:contact@example\.com/);
  await expect(foot.getByRole('link', { name: 'プライバシーポリシー' })).toHaveAttribute('href', '/bosai_site/mochimono/privacy/');
  await expect(foot).toContainText('【運営者名】');
});

test('ソースにメールアドレスを書いていない', async () => {
  const { execSync } = await import('node:child_process');
  const out = execSync("grep -rEn '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[a-z]{2,}' src index.html terms privacy public || true", { cwd: process.cwd() }).toString();
  expect(out.split('\n').filter((l) => l && !l.includes('noreply') && !l.includes('@mochimono'))).toEqual([]);
});
