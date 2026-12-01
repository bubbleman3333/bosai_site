import { expect, test } from '@playwright/test';
import { ALL_PAGES, LANDINGS } from '../src/site.ts';
import { FX, upload, waitDone } from './helpers.ts';

const SITE = 'https://bubbleman3333.github.io/bosai_site/chijimi/';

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
    await expect(page.getByRole('heading', { name: '画像は外部に送信しません' })).toBeVisible();
    await expect(page.locator('.related a')).toHaveCount(ALL_PAGES.length - 1);
    await expect(page.locator('noscript')).toHaveCount(1);
    await ctx.close();
  });
}

test('タイトルと説明文はページごとに重複しない・指定のランディングがそろっている', () => {
  expect(new Set(ALL_PAGES.map((p) => p.title)).size).toBe(ALL_PAGES.length);
  expect(new Set(ALL_PAGES.map((p) => p.description)).size).toBe(ALL_PAGES.length);
  const paths = LANDINGS.map((p) => p.path);
  for (const x of ['asshuku/', 'resize/', 'jpg-png/', 'webp/', 'heic-jpg/', '200kb/', 'mercari/', 'shomei-shashin/', 'exif-sakujo/']) expect(paths).toContain(x);
});

test('ランディングページは用途に合わせた設定・タブで開く', async ({ page }) => {
  await page.goto('./mercari/');
  await expect(page.getByLabel('用途から選ぶ（プリセット）')).toHaveValue('mercari');
  await expect(page.getByRole('tab', { name: '切り抜き・回転' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByTestId('crop-forced')).toContainText('1080×1080px');
  await upload(page, 'photo-gps.jpg');
  await expect(page.getByTestId('crop-box')).toBeVisible();
  await expect(page.getByTestId('out-dims')).toHaveText('1080×1080');

  await page.goto('./200kb/');
  await expect(page.getByLabel('用途から選ぶ（プリセット）')).toHaveValue('kb-200');
  await expect(page.getByTestId('target-on')).toBeChecked();
  await expect(page.locator('#target-kb')).toHaveValue('200');

  await page.goto('./shomei-shashin/');
  await expect(page.getByLabel('用途から選ぶ（プリセット）')).toHaveValue('id-3x4');
  await expect(page.getByTestId('preset-note')).toContainText('413×551px');

  await page.goto('./webp/');
  await expect(page.getByRole('tab', { name: '形式' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('radio', { name: /WebP/ })).toBeChecked();
  await page.goto('./jpg-png/');
  await expect(page.getByRole('radio', { name: /PNG（\.png）/ })).toBeChecked();
  await page.goto('./heic-jpg/');
  await expect(page.getByRole('radio', { name: /JPEG（\.jpg）/ })).toBeChecked();
  await page.goto('./exif-sakujo/');
  await expect(page.getByRole('tab', { name: 'EXIF・名前' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('radio', { name: /すべて消す/ })).toBeChecked();
  await page.goto('./resize/');
  await expect(page.getByRole('tab', { name: 'サイズ' })).toHaveAttribute('aria-selected', 'true');
  await page.goto('./sns-size/');
  await expect(page.getByLabel('用途から選ぶ（プリセット）')).toHaveValue('insta-square');
  await page.goto('./blog-gazou/');
  await expect(page.getByLabel('用途から選ぶ（プリセット）')).toHaveValue('ogp');
  await page.goto('./asshuku/');
  await expect(page.getByRole('tab', { name: '圧縮' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByTestId('target-on')).not.toBeChecked();
  // パンくずからトップへ
  await page.getByRole('navigation', { name: 'パンくずリスト' }).getByRole('link').click();
  await expect(page).toHaveURL(/\/bosai_site\/chijimi\/$/);
});

test('sitemap.xml・robots.txt・OGP 画像・manifest・アイコン・ライセンス文が配信される', async ({ request }) => {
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
  const lic = await (await request.get('licenses/libheif-js-LICENSE.txt')).text();
  expect(lic).toContain('GNU LESSER GENERAL PUBLIC LICENSE');
});

test('規約・プライバシー: canonical と連絡先（環境変数から）・運営者名', async ({ page }) => {
  await page.goto('terms/');
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', `${SITE}terms/`);
  await expect(page.locator('main')).toContainText('contact@example.com');
  await expect(page.locator('main')).toContainText('【運営者名】');
  await expect(page.locator('main')).toContainText('libheif');
  await page.goto('privacy/');
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', `${SITE}privacy/`);
  await expect(page.locator('main')).toContainText('第三者へ送信することはありません');
});

test('フッター: お問い合わせ（mailto）・利用規約・プライバシーポリシー', async ({ page }) => {
  await page.goto('./');
  const footer = page.locator('footer');
  await expect(footer.getByRole('link', { name: 'お問い合わせ' })).toHaveAttribute('href', /^mailto:contact@example\.com\?subject=/);
  await expect(footer).toContainText('【運営者名】');
  await footer.getByRole('link', { name: '利用規約' }).click();
  await expect(page.getByRole('heading', { level: 1, name: '利用規約' })).toBeVisible();
  await page.locator('footer').getByRole('link', { name: 'プライバシーポリシー' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'プライバシーポリシー' })).toBeVisible();
});

test('画像を外部に送信しない: 圧縮・リサイズ・変換・HEIC・ZIP をしても外部通信 0 件、POST 0 件', async ({ page }) => {
  const external: string[] = [];
  const nonGet: string[] = [];
  const all: string[] = [];
  page.on('request', (r) => {
    const u = r.url();
    all.push(u);
    if (u.startsWith('blob:') || u.startsWith('data:')) return;
    if (!u.startsWith('http://localhost:')) external.push(u);
    if (r.method() !== 'GET') nonGet.push(`${r.method()} ${u}`);
  });
  page.on('websocket', (w) => external.push(w.url()));
  await page.goto('./');
  await page.locator('#file-input').setInputFiles([FX('photo-gps.jpg'), FX('sample.heic'), FX('alpha.png')]);
  await waitDone(page, 3);
  await page.getByRole('tab', { name: 'サイズ' }).click();
  await page.getByRole('radio', { name: '長辺', exact: true }).check();
  await page.getByRole('tab', { name: '形式' }).click();
  await page.getByRole('radio', { name: /^WebP（\.webp）/ }).check();
  await waitDone(page);
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('save-all').click()]);
  await dl.path();
  expect(external).toEqual([]);
  expect(nonGet).toEqual([]);
  // 画像ファイル（.jpg など）を取りに行く通信もない（読み込みはすべて端末の中）
  expect(all.filter((u) => /\.(jpe?g|png|heic|webp)(\?|$)/i.test(u) && !u.startsWith('blob:'))).toEqual([]);
  await expect(page.locator('.ad-slot')).toHaveCount(0);
});
