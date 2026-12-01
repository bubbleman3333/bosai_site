import { expect, test } from '@playwright/test';
import { SLUGS } from './helpers.ts';

const SITE = 'https://bubbleman3333.github.io/bosai_site/guide/';

test('記事: canonical・OGP・構造化データ（Article・FAQPage・BreadcrumbList）', async ({ page, request }) => {
  for (const slug of SLUGS.slice(0, 5)) {
    await page.goto(`./${slug}/`);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `${SITE}${slug}/`);
    const og = await page.locator('meta[property="og:image"]').getAttribute('content');
    expect(og).toBe(`${SITE}og/${slug}.png`);
    // OGP 画像は実在する（ローカルのパスで確認）
    const img = await request.get(og!.replace(SITE, './'));
    expect(img.status()).toBe(200);
    expect(img.headers()['content-type']).toContain('image/png');
    const types = await page.locator('script[type="application/ld+json"]').evaluateAll((ss) => ss.map((s) => JSON.parse(s.textContent!)['@type']));
    expect(types).toEqual(['Article', 'FAQPage', 'BreadcrumbList']);
  }
});

test('sitemap.xml・robots.txt・feed.xml', async ({ request }) => {
  const sm = await (await request.get('./sitemap.xml')).text();
  for (const slug of SLUGS) expect(sm).toContain(`<loc>${SITE}${slug}/</loc>`);
  expect(await (await request.get('./robots.txt')).text()).toContain(`Sitemap: ${SITE}sitemap.xml`);
  const feed = await request.get('./feed.xml');
  expect(feed.status()).toBe(200);
  expect((await feed.text()).match(/<item>/g)?.length).toBe(SLUGS.length);
});
