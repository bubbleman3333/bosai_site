import { expect, test } from '@playwright/test';
import { ALL_PAGES, LANDINGS } from '../src/site.ts';
import { FX, grab, openTab, recordDownloads, upload } from './helpers.ts';

const SITE = 'https://bubbleman3333.github.io/bosai_site/tojiru/';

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
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', p.title);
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
    await expect(page.getByRole('heading', { name: 'ファイルは外部に送信しません' })).toBeVisible();
    await expect(page.locator('.related a')).toHaveCount(ALL_PAGES.length - 1);
    await expect(page.locator('noscript')).toHaveCount(1);
    await ctx.close();
  });
}

test('タイトルと説明文はページごとに重複しない・指定のランディングがそろっている', () => {
  expect(new Set(ALL_PAGES.map((p) => p.title)).size).toBe(ALL_PAGES.length);
  expect(new Set(ALL_PAGES.map((p) => p.description)).size).toBe(ALL_PAGES.length);
  expect(new Set(ALL_PAGES.map((p) => p.h1)).size).toBe(ALL_PAGES.length);
  const paths = LANDINGS.map((p) => p.path);
  for (const x of ['ketsugou/', 'bunkatsu/', 'page-sakujo/', 'kaiten/', 'gazou-pdf/', 'pdf-gazou/', 'page-bangou/', 'keiryouka/', 'narabekae/']) expect(paths).toContain(x);
  for (const p of ALL_PAGES) {
    expect(p.description.length, p.id).toBeGreaterThan(70);
    expect(p.description.length, p.id).toBeLessThan(160);
  }
});

test('ランディングページは用途に合わせたタブ・設定で開く', async ({ page }) => {
  const cases: [string, string, string][] = [
    ['ketsugou/', '結合・保存', 'つなげたい PDF'],
    ['bunkatsu/', '分割', '分けたい PDF'],
    ['page-sakujo/', '結合・保存', '削除したい PDF'],
    ['kaiten/', '結合・保存', '回転したい PDF'],
    ['narabekae/', '結合・保存', '並べ替えたい PDF'],
    ['chuushutsu/', '分割', '取り出したい PDF'],
    ['gazou-pdf/', '画像→PDF', 'JPEG・PNG の画像'],
    ['pdf-gazou/', 'PDF→画像', '画像にしたい PDF'],
    ['page-bangou/', '番号・透かし', 'ページ番号を入れたい'],
    ['sukashi/', '番号・透かし', '透かしを入れたい'],
    ['keiryouka/', '情報・軽量化', '軽くしたい PDF'],
  ];
  for (const [path, tab, drop] of cases) {
    await page.goto(`./${path}`);
    await expect(page.getByRole('tab', { name: tab, exact: true }), path).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByTestId('dropzone')).toContainText(drop);
  }
  await page.goto('./chuushutsu/');
  await expect(page.getByRole('radio', { name: '範囲を指定' })).toBeChecked();
  await page.goto('./page-bangou/');
  await expect(page.getByTestId('numbers-on')).toBeChecked();
  await page.goto('./sukashi/');
  await expect(page.getByTestId('wm-on')).toBeChecked();
  await page.goto('./keiryouka/');
  await expect(page.getByRole('radio', { name: '中（おすすめ）' })).toBeChecked();
  // ランディングが変えた設定は保存しない（トップに戻ると元のまま）
  await page.waitForTimeout(400);
  await page.goto('./');
  await openTab(page, '番号・透かし');
  await expect(page.getByTestId('numbers-on')).not.toBeChecked();
  await expect(page.getByTestId('wm-on')).not.toBeChecked();
  await openTab(page, '情報・軽量化');
  await expect(page.getByRole('radio', { name: 'しない' })).toBeChecked();
  await page.goto('./keiryouka/');
  // パンくずからトップへ
  await page.getByRole('navigation', { name: 'パンくずリスト' }).getByRole('link').click();
  await expect(page).toHaveURL(/\/bosai_site\/tojiru\/$/);
});

test('sitemap.xml・robots.txt・OGP 画像・manifest・アイコン・pdf.js の補助ファイル・ライセンス文が配信される', async ({ request }) => {
  const sm = await (await request.get('sitemap.xml')).text();
  for (const p of [...ALL_PAGES.map((x) => x.path), 'terms/', 'privacy/']) expect(sm).toContain(`<loc>${SITE}${p}</loc>`);
  expect(sm.match(/<loc>/g)).toHaveLength(ALL_PAGES.length + 2);
  const robots = await (await request.get('robots.txt')).text();
  expect(robots).toContain(`Sitemap: ${SITE}sitemap.xml`);
  for (const f of ['og.png', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'favicon.svg', 'pdfjs/cmaps/UniJIS-UCS2-H.bcmap', 'pdfjs/standard_fonts/FoxitSans.pfb', 'pdfjs/wasm/openjpeg.wasm']) {
    expect((await request.get(f)).status(), f).toBe(200);
  }
  const manifest = await (await request.get('manifest.webmanifest')).json();
  expect(manifest.start_url).toBe('./');
  expect(await (await request.get('licenses/pdf-lib-LICENSE.txt')).text()).toContain('MIT License');
  expect(await (await request.get('licenses/pdfjs-dist-LICENSE.txt')).text()).toContain('Apache License');
  for (const f of ['preact', 'pako', 'pdf-lib-standard-fonts', 'pdf-lib-upng', 'tslib']) expect((await request.get(`licenses/${f}-LICENSE.txt`)).status(), f).toBe(200);
});

test('規約・プライバシー: canonical と連絡先（環境変数から）・運営者名・ライセンス', async ({ page }) => {
  await page.goto('terms/');
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', `${SITE}terms/`);
  await expect(page.locator('main')).toContainText('contact@example.com');
  await expect(page.locator('main')).toContainText('【運営者名】');
  await expect(page.locator('main')).toContainText('pdf-lib');
  await expect(page.locator('main')).toContainText('Apache License 2.0');
  await expect(page.locator('main')).toContainText('保護の回避');
  await page.locator('main').getByRole('link', { name: 'ライセンス文' }).first().click();
  await expect(page.locator('body')).toContainText('MIT License');
  await page.goto('privacy/');
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', `${SITE}privacy/`);
  await expect(page.locator('main')).toContainText('第三者に送信しません');
});

test('フッター: お問い合わせ（mailto）・利用規約・プライバシーポリシー', async ({ page }) => {
  await page.goto('./ketsugou/');
  const footer = page.locator('footer');
  await expect(footer.getByRole('link', { name: 'お問い合わせ' })).toHaveAttribute('href', /^mailto:contact@example\.com\?subject=/);
  await expect(footer).toContainText('【運営者名】');
  await footer.getByRole('link', { name: '利用規約' }).click();
  await expect(page.getByRole('heading', { level: 1, name: '利用規約' })).toBeVisible();
  await page.locator('footer').getByRole('link', { name: 'プライバシーポリシー' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'プライバシーポリシー' })).toBeVisible();
});

test('ファイルを外部に送信しない: 結合・分割・画像化・番号・透かし・軽量化・パスワード PDF をしても外部通信 0 件、POST 0 件', async ({ page }) => {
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
  await recordDownloads(page);
  await page.goto('./');
  await upload(page, ['a4-3p.pdf', 'chapters-6p.pdf', 'photo.jpg', 'scan.pdf'], 11);
  await openTab(page, '番号・透かし');
  await page.getByTestId('numbers-on').check();
  await page.getByTestId('wm-on').check();
  await openTab(page, '情報・軽量化');
  await page.getByRole('radio', { name: '中（おすすめ）' }).check();
  await grab(page, () => page.getByTestId('save-pdf').click());
  await openTab(page, '分割');
  await page.getByRole('radio', { name: 'しおり（目次）ごと' }).check();
  await grab(page, () => page.getByTestId('split-save').click());
  await openTab(page, 'PDF→画像');
  await grab(page, () => page.getByTestId('img-save').click());
  await page.locator('#file-input').setInputFiles([FX('secret.pdf')]);
  await page.getByTestId('pw-input').fill('tojiru');
  await page.getByRole('button', { name: '開く' }).click();
  await expect(page.getByTestId('page')).toHaveCount(13);
  expect(external).toEqual([]);
  expect(nonGet).toEqual([]);
  // PDF・画像を取りに行く通信もない（読み込みはすべて端末の中）
  expect(all.filter((u) => /\.(pdf|jpe?g|png)(\?|$)/i.test(u) && !u.startsWith('blob:') && !/\/(og|icon-\d+|apple-touch-icon)\.png$/.test(u))).toEqual([]);
  await expect(page.locator('.ad-slot')).toHaveCount(0);
});
