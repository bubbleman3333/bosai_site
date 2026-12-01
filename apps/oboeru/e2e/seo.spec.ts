import { expect, test } from '@playwright/test';
import { ALL_PAGES, LANDINGS } from '../src/site.ts';

const SITE = 'https://bubbleman3333.github.io/bosai_site/oboeru/';

test('トップ: title・canonical・OGP・構造化データ・説明（JS なしでも読める）', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('./');
  await expect(page).toHaveTitle(/^暗記カード・単語帳を無料で作成｜/);
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', SITE);
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', `${SITE}og.png`);
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', SITE);
  const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((x) => JSON.parse(x));
  expect(ld.map((x) => x['@type'])).toEqual(['WebApplication', 'HowTo', 'FAQPage']);
  expect(ld[0].applicationCategory).toBe('EducationalApplication');
  for (const q of ld[2].mainEntity) await expect(page.locator('.faq summary', { hasText: q.name })).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('無料で作れる暗記カード・単語帳');
  await expect(page.locator('#about')).toContainText('データは端末の中だけ');
  await expect(page.locator('.related a')).toHaveCount(LANDINGS.length);
  await ctx.close();
});

test('ランディングは 14〜18 ページで、path と id が重ならない・指定のページがある', () => {
  expect(LANDINGS.length).toBeGreaterThanOrEqual(14);
  expect(LANDINGS.length).toBeLessThanOrEqual(18);
  expect(new Set(LANDINGS.map((l) => l.path)).size).toBe(LANDINGS.length);
  expect(new Set(LANDINGS.map((l) => l.id)).size).toBe(LANDINGS.length);
  for (const p of ['anki-card/', 'tangochou/', 'flashcard/', 'eitango/', 'shikaku/', 'boukyaku-kyokusen/', 'kankaku-hanpuku/', 'aka-sheet/', 'csv-import/', 'insatsu/', 'todoufuken/', 'genso-kigou/', 'kotowaza/', 'yonsentaku/', 'yomiage/'])
    expect(LANDINGS.map((l) => l.path)).toContain(p);
  // 他社の暗記アプリの名前は使わない（path の anki は「暗記」のローマ字）
  for (const p of ALL_PAGES) expect(JSON.stringify({ ...p, path: '', id: '' })).not.toMatch(/Anki|Quizlet|mikan|Memrise|Duolingo/i);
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
    await expect(crumbs.getByRole('link', { name: 'Oboeru（おぼえる）' })).toHaveAttribute('href', '/bosai_site/oboeru/');
    await expect(crumbs.locator('[aria-current=page]')).toHaveText(p.name);
    const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((x) => JSON.parse(x));
    expect(ld.map((x) => x['@type'])).toEqual(['BreadcrumbList', 'HowTo', 'FAQPage']);
    expect(ld[0].itemListElement[1].item).toBe(SITE + p.path);
    expect(ld[2].mainEntity.length).toBe(p.faq.length);
    for (const s of p.sections) await expect(page.getByRole('heading', { name: s.h, exact: true })).toBeVisible();
    await expect(page.locator('table.quick')).toHaveCount(p.tables.length);
    await expect(page.locator('.related a')).toHaveCount(ALL_PAGES.length - 1);
    await ctx.close();
  });
}

test('ランディングを開くと、その画面・デッキ・出し方ですぐ始められる', async ({ page }) => {
  test.setTimeout(90_000);
  const study = (deck: string, mode = 'flip') => async () => {
    await expect(page.locator('#study-deck option:checked')).toHaveText(deck);
    await expect(page.locator(`[data-mode="${mode}"]`)).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByTestId('start')).toBeEnabled();
  };
  const checks: [string, string, () => Promise<void>][] = [
    ['anki-card/', 'カード', async () => expect(page.getByTestId('add-front')).toBeVisible()],
    ['tangochou/', 'カード', async () => expect(page.getByTestId('add-front')).toBeVisible()],
    ['flashcard/', '学習', study('中学英単語（一部）')],
    ['eitango/', '学習', study('中学英単語（一部）')],
    ['shikaku/', 'カード', async () => expect(page.getByTestId('import-text')).toBeInViewport()],
    ['boukyaku-kyokusen/', '記録', async () => expect(page.getByTestId('forecast')).toBeVisible()],
    ['kankaku-hanpuku/', 'ホーム', async () => expect(page.getByTestId('start-all')).toBeVisible()],
    ['aka-sheet/', '学習', study('赤シートの例（理科・社会・数学）', 'cloze')],
    ['csv-import/', 'カード', async () => expect(page.getByTestId('import-text')).toBeInViewport()],
    ['insatsu/', 'カード', async () => expect(page.getByTestId('print-area')).toBeVisible()],
    ['todoufuken/', '学習', study('都道府県と県庁所在地', 'choice')],
    ['genso-kigou/', '学習', study('元素記号')],
    ['kotowaza/', '学習', study('ことわざ', 'choice')],
    ['yonsentaku/', '学習', study('都道府県と県庁所在地', 'choice')],
    ['yomiage/', '学習', study('中学英単語（一部）')],
    ['nyuuryoku/', '学習', study('中学英単語（一部）', 'type')],
  ];
  expect(checks.map((c) => c[0]).sort()).toEqual(LANDINGS.map((l) => l.path).sort());
  for (const [path, tabName, check] of checks) {
    await page.goto(path);
    await expect(page.getByRole('tab', { name: tabName, exact: true }), path).toHaveAttribute('aria-selected', 'true');
    await check();
  }
  // サンプルは二重に追加しない
  const d = await page.evaluate(() => JSON.parse(localStorage.getItem('oboeru:v1:data')!));
  expect(d.decks.filter((x: { sample?: string }) => x.sample === 'eitango')).toHaveLength(1);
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
  await expect(page.locator('main')).toContainText('バックアップ');
  await page.goto('privacy/');
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', `${SITE}privacy/`);
  await expect(page.locator('main')).toContainText('送信されません');
  const foot = page.locator('footer.site-footer');
  await expect(foot.getByRole('link', { name: 'お問い合わせ' })).toHaveAttribute('href', /^mailto:contact@example\.com/);
  await expect(foot.getByRole('link', { name: 'プライバシーポリシー' })).toHaveAttribute('href', '/bosai_site/oboeru/privacy/');
  await expect(foot).toContainText('【運営者名】');
});

test('メールアドレスはソースに書かない（ビルド時の環境変数だけ）', async ({ request }) => {
  const html = await (await request.get('./')).text();
  expect(html).toContain('mailto:contact@example.com');
  const { readFileSync, readdirSync } = await import('node:fs');
  const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]));
  for (const f of [...walk('src'), 'index.html', 'terms/index.html', 'privacy/index.html']) expect(readFileSync(f, 'utf8'), f).not.toMatch(/[\w.+-]+@[\w-]+\.[\w.]+/);
});
