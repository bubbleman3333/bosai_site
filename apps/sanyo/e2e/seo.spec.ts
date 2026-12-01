import { expect, test } from '@playwright/test';
import { ALL_PAGES, LANDINGS } from '../src/site.ts';
import { TOOLS } from '../src/meta.ts';
import { big, fill } from './helpers.ts';

const SITE = 'https://bubbleman3333.github.io/bosai_site/sanyo/';

for (const p of ALL_PAGES) {
  test(`ページ「${p.name}」: title・canonical・OGP・構造化データ・説明・計算式（JS なしでも読める）`, async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false });
    const page = await ctx.newPage();
    const res = await page.goto(`./${p.path}`);
    expect(res?.status()).toBe(200);
    await expect(page).toHaveTitle(p.title);
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', SITE + p.path);
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', SITE + p.path);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', `${SITE}og.png`);
    await expect(page.locator('meta[name=description]')).toHaveAttribute('content', p.description);
    await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /index,follow/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(p.h1);
    const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((x) => JSON.parse(x));
    expect(ld.map((x) => x['@type'])).toEqual(p.id === 'top' ? ['WebApplication', 'FAQPage'] : ['BreadcrumbList', 'FAQPage']);
    const faq = ld[1];
    expect(faq.mainEntity.length).toBe(p.faq.length);
    expect(faq.mainEntity.length).toBeGreaterThanOrEqual(3);
    for (const q of faq.mainEntity) await expect(page.locator('.faq summary', { hasText: q.name })).toHaveCount(1);
    if (p.id !== 'top') {
      await expect(page.getByRole('navigation', { name: 'パンくずリスト' })).toContainText(p.name);
      expect(ld[0].itemListElement.at(-1).item).toBe(SITE + p.path);
    }
    await expect(page.getByRole('heading', { name: '計算式' })).toBeVisible();
    await expect(page.getByRole('heading', { name: '使い方' })).toBeVisible();
    await expect(page.getByRole('heading', { name: '入力した内容は外部に送信しません' })).toBeVisible();
    await expect(page.locator('.related a')).toHaveCount(ALL_PAGES.length - 1);
    await expect(page.locator('footer .disclaimer')).toContainText('概算');
    await expect(page.locator('noscript')).toHaveCount(1);
    await ctx.close();
  });
}

test('ランディングページは用途に合わせたツール・初期値で開く', async ({ page }) => {
  for (const p of LANDINGS) {
    await page.goto(`./${p.path}`);
    const label = TOOLS.find((t) => t.id === p.tool)!.label;
    await expect(page.getByRole('tab', { name: new RegExp(label) }), p.path).toHaveAttribute('aria-selected', 'true');
    await expect(big(page).first()).not.toHaveText('');
  }
  await page.goto('./invoice/');
  await expect(page.getByRole('radio', { name: '複数品目・8%/10% 混在' })).toBeChecked();
  await page.goto('./kuriage-hensai/');
  await expect(page.getByTestId('prepay-result')).toBeVisible();
  await page.goto('./mokuhyo-tsumitate/');
  await expect(page.getByRole('radio', { name: '目標額から逆算' })).toBeChecked();
  // パンくずからトップへ
  await page.getByRole('navigation', { name: 'パンくずリスト' }).getByRole('link').click();
  await expect(page).toHaveURL(/\/bosai_site\/sanyo\/$/);
});

test('sitemap.xml・robots.txt・OGP 画像・manifest・アイコンが配信される', async ({ request }) => {
  const sm = await (await request.get('sitemap.xml')).text();
  for (const p of [...ALL_PAGES.map((x) => x.path), 'terms/', 'privacy/']) expect(sm).toContain(`<loc>${SITE}${p}</loc>`);
  expect(sm.match(/<loc>/g)).toHaveLength(ALL_PAGES.length + 2);
  const robots = await (await request.get('robots.txt')).text();
  expect(robots).toContain(`Sitemap: ${SITE}sitemap.xml`);
  for (const f of ['og.png', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'favicon.svg']) expect((await request.get(f)).status(), f).toBe(200);
  const manifest = await (await request.get('manifest.webmanifest')).json();
  expect(manifest.start_url).toBe('./');
  for (const path of ['shohizei/', 'zeikomi-zeinuki/', 'waribiki/', 'tedori/', 'loan/', 'tsumitate/', 'jikyu-gesshu/', 'percent/', 'tanka-hikaku/']) expect(LANDINGS.map((l) => l.path)).toContain(path);
});

test('手取りのページに前提の表（年度・出典・要確認）がある', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('./tedori/');
  await expect(page.locator('.seo')).toContainText('令和 8 年');
  await expect(page.locator('.seo .badge-check').first()).toHaveText('要確認');
  await expect(page.locator('.seo')).toContainText('協会けんぽ');
  await ctx.close();
});

test('規約・プライバシー: canonical と連絡先（環境変数から）・運営者名', async ({ page }) => {
  await page.goto('terms/');
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', `${SITE}terms/`);
  await expect(page.locator('main')).toContainText('contact@example.com');
  await expect(page.locator('main')).toContainText('【運営者名】');
  await page.goto('privacy/');
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', `${SITE}privacy/`);
  await expect(page.locator('main')).toContainText('第三者へ送信することはありません');
});

test('フッター: お問い合わせ（mailto）・利用規約・プライバシーポリシー・免責', async ({ page }) => {
  await page.goto('./');
  const footer = page.locator('footer');
  await expect(footer.getByRole('link', { name: 'お問い合わせ' })).toHaveAttribute('href', /^mailto:contact@example\.com\?subject=/);
  await expect(footer).toContainText('専門家');
  await footer.getByRole('link', { name: '利用規約' }).click();
  await expect(page.getByRole('heading', { level: 1, name: '利用規約' })).toBeVisible();
  await page.locator('footer').getByRole('link', { name: 'プライバシーポリシー' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'プライバシーポリシー' })).toBeVisible();
});

test('入力内容を外部に送信しない（広告オフの既定では外部通信 0 件）', async ({ page }) => {
  const external: string[] = [];
  const posts: string[] = [];
  page.on('request', (r) => {
    if (!r.url().startsWith('http://localhost')) external.push(r.url());
    if (r.method() !== 'GET') posts.push(r.url());
  });
  await page.goto('./tedori/');
  await fill(page, '年収（額面・税込み）', '7777777');
  await page.getByRole('tab', { name: /ローン返済/ }).click();
  await page.waitForTimeout(400);
  expect(external).toEqual([]);
  expect(posts).toEqual([]);
  await expect(page.locator('.ad-slot')).toHaveCount(0);
  const html = await page.content();
  expect(html).not.toContain('pagead2');
});
