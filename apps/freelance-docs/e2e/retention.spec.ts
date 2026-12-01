import { expect, test } from '@playwright/test';

/** 「もっと便利に」の欄（ホーム画面に追加・ヒント・次はこれ・更新情報・ご意見）と PWA */
test.describe('リピーター化', () => {
  test('初回: 欄が本文の下に出て、次はこれ・更新情報・ご意見のリンクがある。ヒントはまだ出さない', async ({ page }) => {
    await page.goto('./');
    const rt = page.locator('#rt');
    await expect(rt).toBeVisible();
    await expect(rt.getByRole('heading', { level: 2 })).toContainText('もっと便利に');
    // React の描画（#root）の外、その後ろに入る
    expect(await page.evaluate(() => !!(document.getElementById('root')!.compareDocumentPosition(document.getElementById('rt')!) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
    expect(await page.evaluate(() => document.getElementById('root')?.contains(document.getElementById('rt')))).toBe(false);
    await expect(rt.locator('#rt-next a').first()).toHaveAttribute('href', /^\/bosai_site\/[a-z-]+\/$/);
    await expect(rt.locator('#rt-updates')).toHaveAttribute('href', '/bosai_site/tools/updates/');
    await expect(rt.locator('#rt-updates .rt-new')).toHaveCount(0);
    const mail = await rt.locator('#rt-feedback').getAttribute('href');
    expect(mail).toMatch(/^mailto:contact@example\.com\?subject=/);
    expect(decodeURIComponent(mail!)).toContain('【ご意見】');
    await expect(rt.locator('#rt-tip')).toHaveCount(0);
    await expect(rt.locator('#rt-install')).toBeVisible();
    // 最近使ったツールに記録される（同じオリジンの別ツールから読める）
    const recent = await page.evaluate(() => JSON.parse(localStorage.getItem('dougu:v1:recent') ?? '[]'));
    expect(recent[0].id).toBe('freelance-docs');
  });

  test('2 回目の訪問でヒントが出て、止められる。古い既読なら更新情報に NEW', async ({ page }) => {
    await page.addInitScript(() => {
      if (sessionStorage.getItem('rt-init')) return;
      sessionStorage.setItem('rt-init', '1');
      localStorage.setItem('freelance-docs:v1:settings', JSON.stringify({ guideDone: true }));
      localStorage.setItem('dougu:v1:visit:freelance-docs', JSON.stringify({ n: 1, first: '2026-01-01', last: 0 }));
      localStorage.setItem('dougu:v1:updates-seen', JSON.stringify('2000-01-01'));
    });
    await page.goto('./');
    const tip = page.locator('#rt-tip');
    await expect(tip).toBeVisible();
    const first = await tip.locator('.rt-text').textContent();
    await tip.getByRole('button', { name: '次のヒント' }).click();
    await expect(tip.locator('.rt-text')).not.toHaveText(first!);
    await expect(page.locator('#rt-updates .rt-new')).toHaveText('NEW');
    await tip.getByRole('button', { name: 'ヒントを表示しない' }).click();
    await expect(tip).toHaveCount(0);
    await page.locator('#rt-install').getByRole('button', { name: '案内を出さない' }).click();
    await expect(page.locator('#rt-install')).toHaveCount(0);
    await page.reload();
    await expect(page.locator('#rt')).toBeVisible();
    await expect(page.locator('#rt-tip')).toHaveCount(0);
    await expect(page.locator('#rt-install')).toHaveCount(0);
  });

  test('画面を移っても欄は 1 つだけで、React の再描画で消えない', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('freelance-docs:v1:settings', JSON.stringify({ guideDone: true })));
    await page.goto('./#/list');
    await page.goto('./#/home');
    await expect(page.locator('#rt')).toHaveCount(1);
    await expect(page.locator('#rt')).toBeVisible();
  });

  test('PWA: manifest と Service Worker のファイルが配信されている', async ({ page, request }) => {
    await page.goto('./');
    const href = await page.locator('link[rel=manifest]').getAttribute('href');
    const m = await (await request.get(new URL(href!, page.url()).href)).json();
    expect(m.display).toBe('standalone');
    expect(m.icons.length).toBeGreaterThan(0);
    const sw = await request.get('sw.js');
    expect(sw.status()).toBe(200);
    expect(await sw.text()).toContain("addEventListener('fetch'");
  });
});
