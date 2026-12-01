import { expect, test } from '@playwright/test';
import { ALL_PAGES, LANDINGS } from '../src/site.ts';
import { editor, type } from './helpers.ts';

const SITE = 'https://bubbleman3333.github.io/bosai_site/mojikazoe/';

for (const p of ALL_PAGES) {
  test(`ページ「${p.name}」: title・canonical・OGP・構造化データ・説明（JS なしでも読める）`, async ({ browser }) => {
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
    await expect(page.getByRole('heading', { name: '使い方' })).toBeVisible();
    await expect(page.getByRole('heading', { name: '入力した文章は外部に送信しません' })).toBeVisible();
    // 他の用途別ページへのリンク（自分以外すべて）
    await expect(page.locator('.related a')).toHaveCount(ALL_PAGES.length - 1);
    await expect(page.locator('noscript')).toHaveCount(1);
    await ctx.close();
  });
}

test('タイトルと説明文はページごとに重複しない', () => {
  expect(new Set(ALL_PAGES.map((p) => p.title)).size).toBe(ALL_PAGES.length);
  expect(new Set(ALL_PAGES.map((p) => p.description)).size).toBe(ALL_PAGES.length);
});

test('ランディングページは用途に合わせたタブ・媒体・目標で開く', async ({ page }) => {
  await page.goto('./x-moji-count/');
  await expect(page.getByRole('tab', { name: '目標・媒体' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByLabel('媒体を選ぶ')).toHaveValue('x');
  await type(page, 'あ'.repeat(10));
  await expect(page.getByTestId('preset-result')).toContainText('260（全角換算 130 字）');

  await page.goto('./es-moji-count/');
  await expect(page.getByLabel('媒体を選ぶ')).toHaveValue('es-400');
  await expect(page.locator('.target-status')).toContainText('400 字以内');

  await page.goto('./genkou-youshi/');
  await expect(page.getByRole('tab', { name: '原稿用紙' })).toHaveAttribute('aria-selected', 'true');
  // 下書きはページをまたいで共通
  await expect(editor(page)).toHaveValue('あ'.repeat(10));
  await expect(page.getByTestId('genkou-result')).toHaveText('1 行（1 枚目の途中）'.replace('1 行', '1 行'));

  await page.goto('./report-moji-count/');
  await expect(page.getByRole('tab', { name: /^チェック/ })).toHaveAttribute('aria-selected', 'true');
  await page.goto('./bunsho-check/');
  await expect(page.getByRole('tab', { name: /^チェック/ })).toHaveAttribute('aria-selected', 'true');
  await page.goto('./byte-count/');
  await expect(page.getByRole('tab', { name: '数える' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.stat-row', { hasText: 'Shift_JIS' })).toContainText('20 バイト');
  for (const [path, preset] of [
    ['instagram-moji-count/', 'instagram-caption'],
    ['youtube-moji-count/', 'youtube-title'],
    ['meta-description/', 'meta-desc'],
  ]) {
    await page.goto(`./${path}`);
    await expect(page.getByLabel('媒体を選ぶ')).toHaveValue(preset);
  }
  // パンくずからトップへ
  await page.getByRole('navigation', { name: 'パンくずリスト' }).getByRole('link').click();
  await expect(page).toHaveURL(/\/bosai_site\/mojikazoe\/$/);
});

test('sitemap.xml・robots.txt・OGP 画像・manifest・アイコンが配信される', async ({ request }) => {
  const sm = await (await request.get('sitemap.xml')).text();
  for (const p of [...ALL_PAGES.map((x) => x.path), 'terms/', 'privacy/']) expect(sm).toContain(`<loc>${SITE}${p}</loc>`);
  expect(sm.match(/<loc>/g)).toHaveLength(ALL_PAGES.length + 2);
  const robots = await (await request.get('robots.txt')).text();
  expect(robots).toContain(`Sitemap: ${SITE}sitemap.xml`);
  for (const f of ['og.png', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'favicon.svg']) {
    expect((await request.get(f)).status(), f).toBe(200);
  }
  const manifest = await (await request.get('manifest.webmanifest')).json();
  expect(manifest.start_url).toBe('./');
  expect(LANDINGS.length).toBeGreaterThanOrEqual(8);
});

test('規約・プライバシー: canonical と連絡先（環境変数から）', async ({ page }) => {
  await page.goto('terms/');
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', `${SITE}terms/`);
  await expect(page.locator('main')).toContainText('contact@example.com');
  await expect(page.locator('main')).toContainText('【運営者名】');
  await page.goto('privacy/');
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', `${SITE}privacy/`);
  await expect(page.locator('main')).toContainText('第三者へ送信することはありません');
});

test('フッター: お問い合わせ（mailto）・利用規約・プライバシーポリシー', async ({ page }) => {
  await page.goto('./');
  const footer = page.locator('footer');
  await expect(footer.getByRole('link', { name: 'お問い合わせ' })).toHaveAttribute('href', /^mailto:contact@example\.com\?subject=/);
  await footer.getByRole('link', { name: '利用規約' }).click();
  await expect(page.getByRole('heading', { level: 1, name: '利用規約' })).toBeVisible();
  await page.locator('footer').getByRole('link', { name: 'プライバシーポリシー' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'プライバシーポリシー' })).toBeVisible();
});

test('入力した文章を外部に送信しない（広告オフの既定では外部通信 0 件）', async ({ page }) => {
  const external: string[] = [];
  const posts: string[] = [];
  page.on('request', (r) => {
    if (!r.url().startsWith('http://localhost')) external.push(r.url());
    if (r.method() !== 'GET') posts.push(r.url());
  });
  await page.goto('./');
  await type(page, '秘密の文章です。まず最初に見れる。');
  await page.getByRole('tab', { name: /^チェック/ }).click();
  await page.getByRole('tab', { name: '分析' }).click();
  await page.waitForTimeout(500);
  expect(external).toEqual([]);
  expect(posts).toEqual([]);
  await expect(page.locator('.ad-slot')).toHaveCount(0);
});
