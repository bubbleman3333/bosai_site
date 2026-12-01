import { expect, test } from '@playwright/test';
import { ALL_PATHS, CATEGORY_PATHS } from './helpers.ts';

const SITE = 'https://bubbleman3333.github.io/bosai_site/tools/';

test('各ページ: title・description・canonical・OGP・構造化データ', async ({ page }) => {
  const titles = new Set<string>();
  for (const p of ALL_PATHS) {
    await page.goto(`./${p}`);
    const title = await page.title();
    expect(title).toMatch(/Dougubako|どうぐばこ/);
    titles.add(title);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /.{50,}/);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `${SITE}${p}`);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', `${SITE}og.png`);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /^index/);
    await expect(page.locator('h1')).toHaveCount(1);
    const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
    const types = ld.map((s) => JSON.parse(s)['@type']);
    if (p === '') expect(types).toEqual(['WebSite', 'ItemList', 'FAQPage']);
    else if (CATEGORY_PATHS.includes(p)) expect(types.slice(0, 2)).toEqual(['BreadcrumbList', 'ItemList']);
  }
  expect(titles.size).toBe(ALL_PATHS.length);
});

test('sitemap.xml・robots.txt・OGP 画像が配信される', async ({ request }) => {
  const sm = await request.get('sitemap.xml');
  expect(sm.ok()).toBe(true);
  const xml = await sm.text();
  for (const p of ALL_PATHS) expect(xml).toContain(`<loc>${SITE}${p}</loc>`);
  const robots = await (await request.get('robots.txt')).text();
  expect(robots).toContain(`Sitemap: ${SITE}sitemap.xml`);
  const og = await request.get('og.png');
  expect(og.headers()['content-type']).toBe('image/png');
});
