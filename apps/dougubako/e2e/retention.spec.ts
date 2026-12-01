import { expect, test } from '@playwright/test';

/** 最近使ったツール・更新情報・「もっと便利に」の欄と PWA */
test.describe('リピーター化（入口ハブ）', () => {
  test('最近使ったツール: 各ツールを開いた記録があればお気に入りの下に並ぶ', async ({ page }) => {
    await page.goto('./');
    await expect(page.locator('#recent')).toHaveCount(0);
    await page.evaluate(() =>
      localStorage.setItem(
        'dougu:v1:recent',
        JSON.stringify([
          { id: 'tools', at: 30 },
          { id: 'hizuke', at: 20 },
          { id: 'qrin', at: 10 },
        ]),
      ),
    );
    await page.reload();
    const sec = page.locator('#recent');
    await expect(sec.getByRole('heading', { name: '最近使ったツール' })).toBeVisible();
    const links = sec.getByRole('link');
    await expect(links).toHaveCount(2);
    await expect(links.first()).toHaveAttribute('href', '/bosai_site/hizuke/');
    await expect(links.nth(1)).toHaveAttribute('href', '/bosai_site/qrin/');
  });

  test('更新情報: 古い既読なら NEW、ページを開くと既読になり NEW が消える', async ({ page }) => {
    await page.addInitScript(() => {
      if (sessionStorage.getItem('rt-init')) return;
      sessionStorage.setItem('rt-init', '1');
      localStorage.setItem('dougu:v1:updates-seen', JSON.stringify('2000-01-01'));
    });
    await page.goto('./');
    await expect(page.locator('#rt-updates .rt-new')).toHaveText('NEW');
    await expect(page.locator('#rt a', { hasText: 'ほかのツール' })).toHaveCount(0);
    await page.locator('#rt-updates').click();
    await expect(page).toHaveURL(/\/bosai_site\/tools\/updates\/$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('更新情報');
    const latest = await page.locator('article.updates').getAttribute('data-latest');
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('dougu:v1:updates-seen')!))).toBe(latest);
    await page.goto('./');
    await expect(page.locator('#rt-updates')).toBeVisible();
    await expect(page.locator('#rt-updates .rt-new')).toHaveCount(0);
  });

  test('欄は本文の下に 1 つ。ご意見は件名つきの mailto、ヒントは 2 回目から', async ({ page }) => {
    await page.addInitScript(() => {
      if (sessionStorage.getItem('rt-init')) return;
      sessionStorage.setItem('rt-init', '1');
      localStorage.setItem('dougu:v1:visit:tools', JSON.stringify({ n: 1, first: '2026-01-01', last: 0 }));
    });
    await page.goto('./');
    await expect(page.locator('#rt')).toHaveCount(1);
    expect(await page.evaluate(() => document.getElementById('rt')?.nextElementSibling?.matches('footer.site-footer'))).toBe(true);
    await expect(page.locator('#rt-tip')).toBeVisible();
    await expect(page.locator('#rt-next')).toHaveCount(0);
    expect(decodeURIComponent((await page.locator('#rt-feedback').getAttribute('href'))!)).toContain('【ご意見】Dougubako（どうぐばこ）（/bosai_site/tools/）');
  });

  test('PWA: manifest と Service Worker のファイルが配信されている', async ({ page, request }) => {
    await page.goto('./');
    const href = await page.locator('link[rel=manifest]').getAttribute('href');
    const m = await (await request.get(new URL(href!, page.url()).href)).json();
    expect(m.display).toBe('standalone');
    for (const i of m.icons) expect((await request.get(new URL(i.src, new URL(href!, page.url())).href)).status(), i.src).toBe(200);
    const sw = await request.get('sw.js');
    expect(sw.status()).toBe(200);
  });
});
