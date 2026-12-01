import { expect, test } from '@playwright/test';
import { ALL_PAGES, LANDINGS, TRADEMARK_NOTE } from '../src/site.ts';

const SITE = 'https://bubbleman3333.github.io/bosai_site/qrin/';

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
    if (p.id !== 'top') {
      await expect(page.getByRole('navigation', { name: 'パンくずリスト' })).toContainText(p.name);
      expect(ld[0].itemListElement[1].item).toBe(SITE + p.path);
    }
    await expect(page.getByRole('heading', { name: '使い方' })).toBeVisible();
    await expect(page.getByRole('heading', { name: '入力内容や画像は外部に送信しません' })).toBeVisible();
    await expect(page.locator('.related a')).toHaveCount(ALL_PAGES.length - 1);
    await expect(page.locator('noscript')).toHaveCount(1);
    await expect(page.locator('footer')).toContainText(TRADEMARK_NOTE);
    await ctx.close();
  });
}

test('タイトルと説明文はページごとに重複しない', () => {
  expect(new Set(ALL_PAGES.map((p) => p.title)).size).toBe(ALL_PAGES.length);
  expect(new Set(ALL_PAGES.map((p) => p.description)).size).toBe(ALL_PAGES.length);
  expect(LANDINGS.map((p) => p.path)).toEqual(expect.arrayContaining(['url/', 'wifi/', 'meishi/', 'line/', 'yomitori/', 'logo-iri/', 'ikkatsu/', 'insatsu/', 'event/']));
});

test('ランディングページは用途に合わせた画面で開く', async ({ page }) => {
  const radio = (name: RegExp) => page.getByRole('radio', { name });
  await page.goto('./wifi/');
  await expect(radio(/Wi-Fi/)).toHaveAttribute('aria-checked', 'true');
  await page.goto('./meishi/');
  await expect(radio(/連絡先/)).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByLabel('姓', { exact: true })).toBeVisible();
  await page.goto('./line/');
  await expect(radio(/SNS/)).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByLabel('サービス')).toHaveValue('line-official');
  await page.goto('./sns/');
  await expect(page.getByLabel('サービス')).toHaveValue('instagram');
  await page.goto('./event/');
  await expect(radio(/予定/)).toHaveAttribute('aria-checked', 'true');
  await page.goto('./chizu/');
  await expect(radio(/地図/)).toHaveAttribute('aria-checked', 'true');
  await page.goto('./logo-iri/');
  await expect(page.locator('#design-logo')).toHaveAttribute('open', '');
  await page.goto('./insatsu/');
  await expect(page.locator('.pdf-box')).toHaveAttribute('open', '');
  await page.goto('./yomitori/');
  await expect(page.getByRole('tab', { name: '読み取る' })).toHaveAttribute('aria-selected', 'true');
  await page.goto('./ikkatsu/');
  await expect(page.getByRole('tab', { name: 'まとめて作る' })).toHaveAttribute('aria-selected', 'true');
  await page.goto('./url/');
  await expect(radio(/URL/)).toHaveAttribute('aria-checked', 'true');
  // パンくずからトップへ
  await page.getByRole('navigation', { name: 'パンくずリスト' }).getByRole('link').click();
  await expect(page).toHaveURL(/\/bosai_site\/qrin\/$/);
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
  expect(LANDINGS.length).toBeGreaterThanOrEqual(9);
});

test('規約・プライバシー: canonical と連絡先（環境変数から）・商標', async ({ page }) => {
  await page.goto('terms/');
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', `${SITE}terms/`);
  await expect(page.locator('main')).toContainText('contact@example.com');
  await expect(page.locator('main')).toContainText('【運営者名】');
  await expect(page.locator('main')).toContainText('株式会社デンソーウェーブの登録商標');
  await page.goto('privacy/');
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', `${SITE}privacy/`);
  await expect(page.locator('main')).toContainText('録画・保存・送信はしません');
});

test('フッター: お問い合わせ（mailto）・利用規約・プライバシーポリシー・商標表記', async ({ page }) => {
  await page.goto('./');
  const footer = page.locator('footer');
  await expect(footer.getByRole('link', { name: 'お問い合わせ' })).toHaveAttribute('href', /^mailto:contact@example\.com\?subject=/);
  await expect(footer).toContainText('「QR コード」は株式会社デンソーウェーブの登録商標です。');
  await expect(footer).toContainText('【運営者名】');
  await footer.getByRole('link', { name: '利用規約' }).click();
  await expect(page.getByRole('heading', { level: 1, name: '利用規約' })).toBeVisible();
  await page.locator('footer').getByRole('link', { name: 'プライバシーポリシー' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'プライバシーポリシー' })).toBeVisible();
});
