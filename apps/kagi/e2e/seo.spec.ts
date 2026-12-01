import { expect, test } from '@playwright/test';
import { ALL_PAGES, LANDINGS } from '../src/site.ts';
import { TOOL_LABEL } from '../src/lib/storage.ts';
import { open, watchExternal } from './helpers.ts';

const SITE = 'https://bubbleman3333.github.io/bosai_site/kagi/';

test('トップ: title・canonical・OGP・構造化データ・説明（JS なしでも読める）', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('./');
  await expect(page).toHaveTitle(/パスワード生成・強度チェック/);
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', SITE);
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', `${SITE}og.png`);
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', SITE);
  await expect(page.locator('meta[name=description]')).toHaveAttribute('content', /送信しません/);
  const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((x) => JSON.parse(x));
  expect(ld.map((x) => x['@type'])).toEqual(['WebApplication', 'HowTo', 'FAQPage']);
  for (const q of ld[2].mainEntity) await expect(page.locator('.faq summary', { hasText: q.name })).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('強いパスワードを、端末の中だけで。');
  await expect(page.getByRole('heading', { name: 'パスワードを安全に使うために' })).toBeVisible();
  for (const t of ['使い回さない', 'パスワード管理アプリに任せる', '二段階認証（二要素認証）をオンに']) await expect(page.locator('.safety')).toContainText(t);
  await expect(page.locator('noscript')).toHaveCount(1);
  await ctx.close();
});

test('ランディングは 14〜18 ページ', () => {
  expect(LANDINGS.length).toBeGreaterThanOrEqual(14);
  expect(LANDINGS.length).toBeLessThanOrEqual(18);
  for (const p of ['password/', 'password-check/', 'passphrase/', 'oboeyasui/', 'pin/', 'kigou-nashi/', 'uuid/', 'ulid/', 'sha256/', 'md5/', 'hash-file/', 'hmac/', 'base64/', 'random-string/', 'wifi-password/'])
    expect(LANDINGS.map((x) => x.path)).toContain(p);
  expect(new Set(ALL_PAGES.map((p) => p.title)).size).toBe(ALL_PAGES.length);
  expect(new Set(ALL_PAGES.map((p) => p.description)).size).toBe(ALL_PAGES.length);
});

for (const p of LANDINGS) {
  test(`ランディング ${p.path}: canonical・パンくず・FAQ・用途別リンク（JS なし）`, async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false });
    const page = await ctx.newPage();
    const res = await page.goto(p.path);
    expect(res!.status()).toBe(200);
    await expect(page).toHaveTitle(p.title);
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', SITE + p.path);
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', SITE + p.path);
    await expect(page.locator('meta[name=description]')).toHaveAttribute('content', p.description);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(p.h1);
    const crumbs = page.getByRole('navigation', { name: 'パンくずリスト' });
    await expect(crumbs.getByRole('link', { name: 'Kagi（かぎ）' })).toHaveAttribute('href', '/bosai_site/kagi/');
    await expect(crumbs.locator('[aria-current=page]')).toHaveText(p.name);
    const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((x) => JSON.parse(x));
    expect(ld.map((x) => x['@type'])).toEqual(['BreadcrumbList', 'HowTo', 'FAQPage']);
    expect(ld[0].itemListElement[1].item).toBe(SITE + p.path);
    expect(ld[2].mainEntity.length).toBe(p.faq.length);
    for (const s of p.sections) await expect(page.getByRole('heading', { name: s.h })).toBeVisible();
    await expect(page.locator('.related a')).toHaveCount(ALL_PAGES.length - 1);
    await expect(page.locator('#app')).toHaveAttribute('data-tool', p.tool);
    await ctx.close();
  });
}

test('ランディングを開くと、そのページのツールが選ばれている', async ({ page }) => {
  for (const p of LANDINGS) {
    await open(page, p.path);
    await expect(page.getByRole('tab', { name: TOOL_LABEL[p.tool], exact: true })).toHaveAttribute('aria-selected', 'true');
  }
});

test('sitemap.xml・robots.txt・OGP 画像・manifest・アイコン', async ({ request }) => {
  const sm = await (await request.get('sitemap.xml')).text();
  for (const p of [...ALL_PAGES.map((x) => x.path), 'terms/', 'privacy/']) expect(sm).toContain(`<loc>${SITE}${p}</loc>`);
  expect((sm.match(/<url>/g) ?? []).length).toBe(ALL_PAGES.length + 2);
  const robots = await (await request.get('robots.txt')).text();
  expect(robots).toContain(`Sitemap: ${SITE}sitemap.xml`);
  for (const f of ['og.png', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'favicon.svg', 'sw.js']) expect((await request.get(f)).status(), f).toBe(200);
  const manifest = await (await request.get('manifest.webmanifest')).json();
  expect(manifest.start_url).toBe('./');
});

test('規約・プライバシー: canonical と連絡先（環境変数から）・運営者名はプレースホルダー', async ({ page }) => {
  await page.goto('terms/');
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', `${SITE}terms/`);
  await expect(page.getByRole('link', { name: 'contact@example.com' })).toHaveAttribute('href', /^mailto:contact@example\.com\?subject=/);
  await expect(page.locator('main')).toContainText('【運営者名】');
  await page.goto('privacy/');
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', `${SITE}privacy/`);
  await expect(page.locator('main')).toContainText('サーバーへ送られません');
  const foot = page.locator('footer.site-footer');
  await expect(foot.getByRole('link', { name: 'お問い合わせ' })).toHaveAttribute('href', /^mailto:contact@example\.com/);
  await expect(foot.getByRole('link', { name: '利用規約' })).toHaveAttribute('href', '/bosai_site/kagi/terms/');
  await expect(foot).toContainText('【運営者名】');
});

test('既定では外部ホストに通信しない（広告オフ）。全ツールを使っても 0 件', async ({ page }) => {
  const external: string[] = [];
  watchExternal(page, external);
  for (const p of ['./', 'password-check/', 'sha256/', 'terms/', 'privacy/']) await page.goto(p);
  await open(page);
  // トップは前回使ったツールで開くので、パスワードを選びなおす
  await page.getByRole('tab', { name: 'パスワード', exact: true }).click();
  await page.getByRole('button', { name: 'もう一度作る' }).click();
  for (const t of ['パスフレーズ', 'PIN', '強度チェック', 'UUID・ULID', 'ランダム文字列', 'ハッシュ', 'ファイル', 'HMAC', 'Base64']) {
    await page.getByRole('tab', { name: t, exact: true }).click();
    if (t === '強度チェック') await page.getByLabel('調べるパスワード').fill('correct horse battery staple');
    if (t === 'ハッシュ') await page.getByLabel('ハッシュを計算する文字列（UTF-8）').fill('abc');
    if (t === 'ファイル') await page.locator('#fh-file').setInputFiles({ name: 'a.bin', mimeType: 'application/octet-stream', buffer: Buffer.alloc(1000, 7) });
    if (t === 'HMAC') await page.getByLabel('秘密鍵').fill('key');
    if (t === 'Base64') await page.getByLabel('変換する文字（UTF-8）').fill('abc');
  }
  await page.waitForTimeout(300);
  expect(external).toEqual([]);
  await expect(page.locator('.ad-slot')).toHaveCount(0);
});
