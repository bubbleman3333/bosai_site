import { expect, test } from '@playwright/test';

const SITE = 'https://bubbleman3333.github.io/bosai_site/hizuke/';
const PAGES = [
  { path: '', h1: '日付の計算、まとめてひとつで', tool: '日数計算' },
  { path: 'nissu/', h1: '日数計算 — 日付から日付まで何日？', tool: '日数計算' },
  { path: 'nanichigo/', h1: '何日後・何日前の計算', tool: '何日後・何日前' },
  { path: 'eigyoubi/', h1: '営業日計算 — 土日祝を除いて数える', tool: '営業日計算' },
  { path: 'kigen/', h1: '期限・締め切りの計算', tool: '期限・締め切り' },
  { path: 'nenrei/', h1: '年齢計算 — 生年月日から', tool: '年齢・学年' },
  { path: 'gakunen/', h1: '学年早見表と入学・卒業年の計算', tool: '年齢・学年' },
  { path: 'wareki/', h1: '和暦⇔西暦の変換', tool: '和暦⇔西暦' },
  { path: 'jikan/', h1: '時間計算 — 時刻の差・勤務時間・時給', tool: '時間計算' },
  { path: 'shukujitsu/', h1: '祝日一覧と連休カレンダー', tool: '祝日カレンダー' },
  { path: 'nenrei-hayamihyou/', h1: '年齢早見表（2026年）', tool: '年齢・学年' },
  { path: 'wareki-hayamihyou/', h1: '和暦早見表（明治〜令和）', tool: '和暦⇔西暦' },
  { path: 'nenrei-hayamihyou/2027/', h1: '2027年（令和9年）の年齢早見表', tool: '年齢・学年' },
  { path: 'shukujitsu/2027/', h1: '2027年（令和9年）の祝日一覧', tool: '祝日カレンダー' },
];

for (const p of PAGES) {
  test(`SEO: /${p.path}（title・canonical・OGP・構造化データ・ツール）`, async ({ page }) => {
    await page.goto(`./${p.path}`);
    await expect(page.locator('h1')).toHaveText(p.h1);
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', SITE + p.path);
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', SITE + p.path);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', `${SITE}og.png`);
    const title = await page.title();
    expect(title).toContain('Hizuke');
    expect((await page.locator('meta[name=description]').getAttribute('content'))!.length).toBeGreaterThan(50);
    const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
    const types = ld.map((t) => JSON.parse(t)['@type']);
    expect(types).toContain('FAQPage');
    expect(types).toContain(p.path ? 'BreadcrumbList' : 'WebApplication');
    const faq = JSON.parse(ld.find((t) => t.includes('FAQPage'))!);
    expect(faq.mainEntity.length).toBeGreaterThanOrEqual(2);
    await expect(page.locator('.faq-item')).toHaveCount(faq.mainEntity.length);
    if (p.path) await expect(page.getByRole('navigation', { name: 'パンくずリスト' })).toBeVisible();
    await expect(page.getByRole('tab', { name: p.tool })).toHaveAttribute('aria-selected', 'true');
  });
}

test('パンくず: 年ごとのページは親をたどる', async ({ page }) => {
  await page.goto('./nenrei-hayamihyou/2027/');
  const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
  const bc = JSON.parse(ld.find((t) => t.includes('BreadcrumbList'))!);
  expect(bc.itemListElement.map((x: { name: string }) => x.name)).toEqual(['Hizuke（ひづけ）', '年齢計算', '年齢早見表', '2027年（令和9年）の年齢早見表']);
  await expect(page.getByRole('navigation', { name: 'パンくずリスト' }).getByRole('link')).toHaveCount(3);
});

test.describe('JavaScript なしでも読める', () => {
  test.use({ javaScriptEnabled: false });
  test('早見表・祝日一覧・FAQ・説明', async ({ page }) => {
    await page.goto('./nenrei-hayamihyou/');
    await expect(page.locator('table.hayami tbody tr')).toHaveCount(106);
    await expect(page.locator('table.hayami tr', { hasText: '1989年' })).toContainText('昭和64年／平成元年');
    await expect(page.locator('table.hayami tr', { hasText: '1966年' })).toContainText('還暦');
    await expect(page.locator('#app noscript')).toHaveCount(1);
    await page.goto('./wareki-hayamihyou/');
    await expect(page.locator('table.hayami tr', { hasText: '2019年' }).first()).toContainText('平成31年／令和元年');
    await expect(page.locator('table.hayami tr', { hasText: '1868年' })).toContainText('明治元年');
    await page.goto('./shukujitsu/2026/');
    await expect(page.locator('table.holidays tbody tr')).toHaveCount(18);
    await expect(page.locator('table.holidays')).toContainText('国民の休日');
    await expect(page.getByRole('link', { name: '2030年' })).toHaveAttribute('href', '/bosai_site/hizuke/shukujitsu/2030/');
    await page.goto('./gakunen/');
    await expect(page.locator('table.hayami tr', { hasText: '小学 1 年生' })).toContainText('2019年4月2日〜2020年4月1日');
    await page.goto('./kigen/');
    await expect(page.getByRole('heading', { name: '法律の期間の数え方（民法 140〜143 条）' })).toBeVisible();
    await expect(page.locator('.faq-item').first()).toContainText('「14 日以内」に初日は含まれますか？');
  });
});

test('sitemap.xml・robots.txt', async ({ request }) => {
  const sm = await (await request.get('sitemap.xml')).text();
  for (const p of PAGES) expect(sm).toContain(`<loc>${SITE}${p.path}</loc>`);
  expect(sm).toContain(`<loc>${SITE}terms/</loc>`);
  expect(sm.match(/<url>/g)!.length).toBe(1 + 11 + 16 + 8 + 2);
  const robots = await (await request.get('robots.txt')).text();
  expect(robots).toContain(`Sitemap: ${SITE}sitemap.xml`);
});

test('フッター・規約・プライバシー（連絡先は環境変数から）', async ({ page }) => {
  await page.goto('./');
  const footer = page.locator('footer');
  await expect(footer.getByRole('link', { name: 'お問い合わせ' })).toHaveAttribute('href', 'mailto:contact@example.com?subject=%E3%80%90%E3%81%8A%E5%95%8F%E3%81%84%E5%90%88%E3%82%8F%E3%81%9B%E3%80%91Hizuke');
  await expect(footer).toContainText('【運営者名】');
  await footer.getByRole('link', { name: '利用規約' }).click();
  await expect(page.locator('h1')).toHaveText('利用規約');
  await expect(page.locator('main')).toContainText('contact@example.com');
  await expect(page).toHaveTitle('利用規約｜Hizuke（ひづけ）');
  await page.locator('footer').getByRole('link', { name: 'プライバシーポリシー' }).click();
  await expect(page.locator('h1')).toHaveText('プライバシーポリシー');
  await expect(page.locator('main')).toContainText('送信することはありません');
});
