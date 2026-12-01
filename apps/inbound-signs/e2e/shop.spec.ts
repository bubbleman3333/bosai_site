import { expect, test } from '@playwright/test';
import { decodeQrElement, gotoFresh, openTab } from './helpers';

test.use({ deviceScaleFactor: 3 });

test.describe('店舗情報', () => {
  test('店舗情報の時刻が掲示物に入り、Wi-Fi の QR を読むと接続文字列が一致する', async ({ page }) => {
    await gotoFresh(page, '#/shop');
    await page.locator('input[name=shop]').fill('居酒屋さくら');
    await page.locator('input[name=shopEn]').fill('Izakaya Sakura');
    await page.locator('input[name=open]').fill('11:00');
    await page.locator('input[name=close]').fill('22:00');
    await page.locator('input[name=lastOrder]').fill('21:30');
    await page.locator('input[name=wifiSsid]').fill('Sakura;Guest');
    await page.locator('input[name=wifiPassword]').fill('p:ss,1"2');

    await openTab(page, '#/signs');
    await page.locator('[data-sign-id="open-hours"]').click();
    const titles = await page.locator('.print-target .sign-title').allTextContents();
    expect(titles).toHaveLength(5);
    for (const t of titles) expect(t).toMatch(/11:00.*22:00/);
    await expect(page.locator('.from-profile').first()).toContainText('11:00');

    await page.locator('[data-sign-id="last-order"]').click();
    for (const t of await page.locator('.print-target .sign-title').allTextContents()) expect(t).toContain('21:30');
    // 掲示物側の入力が優先
    await page.locator('input[data-var=time]').fill('20:45');
    for (const t of await page.locator('.print-target .sign-title').allTextContents()) expect(t).toContain('20:45');

    await page.getByTestId('show-shop-name').check();
    await expect(page.getByTestId('sign-shop')).toHaveText('居酒屋さくら / Izakaya Sakura');

    await page.locator('[data-sign-id="wifi"]').click();
    await page.getByTestId('wifi-qr-toggle').check();
    const qr = page.getByTestId('wifi-qr');
    await expect(qr).toHaveAttribute('src', /^data:image\/svg/);
    expect(await decodeQrElement(qr)).toBe('WIFI:T:WPA;S:Sakura\\;Guest;P:p\\:ss\\,1\\"2;;');
  });

  test('店名はメニューの QR と閲覧ページにも反映される', async ({ page, context }) => {
    await gotoFresh(page, '#/shop');
    await page.locator('input[name=shop]').fill('そば処');
    await openTab(page, '#/menu');
    await expect(page.getByTestId('menu-shop-name')).toHaveText('そば処');
    await page.getByTestId('add-item').click();
    await page.locator('.item-row input[name=ja]').fill('ざるそば');
    const href = await page.getByTestId('open-viewer').first().getAttribute('href');
    const v = await context.newPage();
    await v.goto(href!);
    await expect(v.locator('.v-header h1')).toContainText('そば処');
  });
});
