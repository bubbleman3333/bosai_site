import { expect, test } from '@playwright/test';
import { ALL_PAGES, LANDINGS } from '../src/site.ts';

const SITE = 'https://bubbleman3333.github.io/bosai_site/shoumei/';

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
    await expect(page.getByRole('heading', { name: '写真は外部に送信しません', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: '申請の前に確認してください' })).toBeVisible();
    await expect(page.locator('#about')).toContainText('申請先の最新の案内を確認してください');
    await expect(page.locator('.related a')).toHaveCount(ALL_PAGES.length - 1);
    await expect(page.locator('noscript')).toHaveCount(1);
    await ctx.close();
  });
}

test('タイトルと説明文はページごとに重複せず、用途別ページがそろっている', () => {
  expect(new Set(ALL_PAGES.map((p) => p.title)).size).toBe(ALL_PAGES.length);
  expect(new Set(ALL_PAGES.map((p) => p.description)).size).toBe(ALL_PAGES.length);
  expect(LANDINGS.map((p) => p.path)).toEqual(
    expect.arrayContaining(['rirekisho/', 'passport/', 'mynumber/', 'menkyo/', 'zairyu-card/', 'juken/', 'visa/', 'l-ban/', '2l-ban/', 'convenience-print/', 'haikei-shiro/', 'size-ichiran/', 'smartphone/', 'jiyuu-size/', 'shuukatsu/']),
  );
  expect(LANDINGS.length).toBeGreaterThanOrEqual(14);
  expect(LANDINGS.length).toBeLessThanOrEqual(18);
});

test('ランディングページは用途に合わせた状態で開く', async ({ page }) => {
  const checked = async (name: RegExp) => expect(page.getByRole('radio', { name })).toBeChecked();
  for (const [path, name] of [
    ['rirekisho/', /^履歴書/],
    ['passport/', /^パスポート/],
    ['mynumber/', /^マイナンバーカード/],
    ['menkyo/', /^運転免許証/],
    ['zairyu-card/', /^在留カード/],
    ['juken/', /受験票・資格試験/],
    ['visa/', /2 × 2 インチ/],
    ['shuukatsu/', /就活/],
  ] as const) {
    await page.goto(`./${path}`);
    await checked(name);
    await expect(page.locator('.loader-size')).toBeVisible();
  }
  await page.goto('./size-ichiran/');
  await expect(page.locator('table.size-table tbody tr')).toHaveCount(12);
  await expect(page.locator('table.size-table')).toContainText('外務省');
  await page.goto('./haikei-shiro/');
  await expect(page.getByRole('tab', { name: '背景' })).toHaveAttribute('aria-selected', 'true');
  for (const [path, paper] of [
    ['l-ban/', 'l'],
    ['2l-ban/', '2l'],
    ['convenience-print/', 'l'],
    ['a4-insatsu/', 'a4'],
  ] as const) {
    await page.goto(`./${path}`);
    await expect(page.getByRole('tab', { name: '印刷・保存' })).toHaveAttribute('aria-selected', 'true');
    await page.getByRole('button', { name: /サンプル/ }).click();
    await expect(page.getByTestId('paper')).toHaveValue(paper);
  }
  await page.getByRole('navigation', { name: 'パンくずリスト' }).getByRole('link').click();
  await expect(page).toHaveURL(/\/bosai_site\/shoumei\/$/);
});

test('sitemap.xml・robots.txt・OGP 画像・manifest・アイコンが配信される', async ({ request }) => {
  const sm = await (await request.get('sitemap.xml')).text();
  for (const p of [...ALL_PAGES.map((x) => x.path), 'terms/', 'privacy/']) expect(sm).toContain(`<loc>${SITE}${p}</loc>`);
  expect(sm.match(/<loc>/g)).toHaveLength(ALL_PAGES.length + 2);
  const robots = await (await request.get('robots.txt')).text();
  expect(robots).toContain(`Sitemap: ${SITE}sitemap.xml`);
  for (const f of ['og.png', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'favicon.svg', 'sw.js']) {
    expect((await request.get(f)).status(), f).toBe(200);
  }
  const manifest = await (await request.get('manifest.webmanifest')).json();
  expect(manifest.start_url).toBe('./');
});

test('規約・プライバシー: canonical と連絡先（環境変数から）・運営者名', async ({ page }) => {
  await page.goto('terms/');
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', `${SITE}terms/`);
  await expect(page.locator('main')).toContainText('contact@example.com');
  await expect(page.locator('main')).toContainText('【運営者名】');
  await expect(page.locator('main')).toContainText('提出先の基準');
  await page.goto('privacy/');
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', `${SITE}privacy/`);
  await expect(page.locator('main')).toContainText('録画・保存・送信はしません');
  await expect(page.locator('main')).toContainText('写真は既定では保存しません');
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

test('ソースにメールアドレスを書いていない（ビルド時の環境変数だけ）', async () => {
  const { readFileSync, readdirSync, statSync } = await import('node:fs');
  const { join } = await import('node:path');
  const walk = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
  for (const f of [...walk('src'), 'index.html', 'terms/index.html', 'privacy/index.html']) {
    expect(readFileSync(f, 'utf8'), f).not.toMatch(/[\w.+-]+@[\w-]+\.[\w.]+/);
  }
});
