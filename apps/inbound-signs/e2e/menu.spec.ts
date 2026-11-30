import { expect, test } from '@playwright/test';
import { gotoFresh, makeSampleMenu, openAndSettle, seedState } from './helpers';

test.describe('メニュー', () => {
  test('3 品入力 → QR → 閲覧ページで同じ内容', async ({ page, context }) => {
    const href = await makeSampleMenu(page);
    await expect(page.locator('.item-row').first().locator('input[name=romaji]')).toHaveValue('Shoyuramen');
    await expect(page.locator('.menu-editor .disclaimer')).toContainText('最終確認は店舗の責任');
    const viewer = await context.newPage();
    await viewer.goto(href);
    const text = viewer.locator('.viewer');
    for (const s of ['Soy Sauce Ramen', 'Shrimp Tempura', 'Sake (cold)', '¥900']) await expect(text).toContainText(s);
  });

  test('アレルゲン 29 品目（義務 9・推奨 20）を選べ、区別して表示される', async ({ page }) => {
    await gotoFresh(page, '#/menu');
    await page.getByTestId('add-item').click();
    const row = page.locator('.item-row').first();
    await expect(row.locator('.tier-mandatory input')).toHaveCount(9);
    await expect(row.locator('.tier-recommended input')).toHaveCount(20);
  });

  test('再読み込みしても入力が残る', async ({ page }) => {
    await makeSampleMenu(page);
    await page.waitForTimeout(500);
    await page.reload();
    await expect(page.locator('.item-row')).toHaveCount(3);
    await expect(page.getByTestId('menu-shop-name')).toHaveText('居酒屋さくら');
  });

  test('「すべて消す」で空になる', async ({ page }) => {
    await makeSampleMenu(page);
    page.once('dialog', (d) => d.accept());
    await page.getByRole('button', { name: 'すべて消す' }).click();
    await expect(page.locator('.item-row')).toHaveCount(0);
  });

  test('URL が 2,000 字を超えると QR を出さず分割を案内する（1 つの QR にまとめる場合）', async ({ page }) => {
    const items = Array.from({ length: 40 }, (_, i) => ({
      ja: `特製濃厚魚介豚骨醤油らーめん全部のせ${i}`,
      romaji: `Tokusei Noko Gyokai Tonkotsu Shoyu Ramen ${i}`,
      en: `Special Rich Seafood Pork Bone Soy Ramen No.${i}`,
      price: 1000 + i,
      allergens: ['wheat'],
      pictograms: [],
    }));
    await seedState(page, '#/menu', { name: '長いメニュー', nameEn: 'Long' }, { items }, { prefs: { singleQr: true } });
    await expect(page.getByTestId('single-qr')).toBeChecked();
    await expect(page.locator('.qr-panel')).toHaveAttribute('data-url-class', 'too-long');
    await expect(page.locator('.qr-panel img.qr-img')).toHaveCount(0);
    await expect(page.locator('.qr-panel .notice-error')).toContainText('品数を減らす');
    // まとめるのをやめると自動で分割されて QR が出る
    await page.getByTestId('single-qr').uncheck();
    expect(Number(await page.locator('.qr-panel').getAttribute('data-parts'))).toBeGreaterThan(1);
  });

  test('第1弾（v1）の保存データが移行される', async ({ page }) => {
    await openAndSettle(page);
    await page.evaluate(() => {
      localStorage.clear();
      localStorage.setItem(
        'inbound-signs:menu:v1',
        JSON.stringify({ shop: '旧データの店', shopEn: 'Old Shop', items: [{ ja: '枝豆', romaji: 'Edamame', en: 'Edamame', price: 400, allergens: ['soybean'], pictograms: [] }] }),
      );
    });
    await page.goto('/#/menu');
    await page.reload();
    await expect(page.getByTestId('menu-shop-name')).toHaveText('旧データの店');
    await expect(page.locator('.item-row input[name=ja]')).toHaveValue('枝豆');
    expect(await page.evaluate(() => localStorage.getItem('inbound-signs:menu:v1'))).not.toBeNull();
  });
});
