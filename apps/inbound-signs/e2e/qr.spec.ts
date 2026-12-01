import { expect, test } from '@playwright/test';
import { addDishes, decodeQrElement, gotoFresh, manyItems, SAMPLE_DISHES, seedState, setShopName, TWO_CATS } from './helpers';

// QR を細かく撮るため、ピクセル密度を上げたコンテキストで実行する。
// 倍率 4 だと 1 モジュールが 4.67px になり、縁のにじみで jsQR が読めないことがあった（3・5・6・8 は読める）。
test.use({ deviceScaleFactor: 3 });

test.describe('QR を実際にデコードする', () => {
  test('画面の QR を読むと閲覧ページの URL で、開くと同じ内容', async ({ page, context }) => {
    await gotoFresh(page, '#/menu');
    await setShopName(page, '居酒屋さくら', 'Izakaya Sakura');
    await addDishes(page, SAMPLE_DISHES);
    const img = page.locator('.qr-panel img.qr-img').first();
    await expect(img).toHaveAttribute('src', /^data:image\/svg/);
    const url = await decodeQrElement(img);
    const href = await page.getByTestId('open-viewer').first().getAttribute('href');
    expect(url).toBe(href);
    const v = await context.newPage();
    await v.goto(url!);
    for (const s of ['Soy Sauce Ramen', 'Shrimp Tempura', 'Sake (cold)']) await expect(v.locator('.viewer')).toContainText(s);
  });

  test('印刷メディアのメニュー面の QR も読める', async ({ page }) => {
    await gotoFresh(page, '#/menu');
    await setShopName(page, '居酒屋さくら', 'Izakaya Sakura');
    await addDishes(page, SAMPLE_DISHES.slice(0, 1));
    const href = await page.getByTestId('open-viewer').first().getAttribute('href');
    await page.emulateMedia({ media: 'print' });
    const img = page.locator('.menu-sheet .menu-qr img').first();
    await expect(img).toBeVisible();
    expect(await decodeQrElement(img)).toBe(href);
  });

  test('45 品 → QR が複数に分かれ、各 QR を読んで開くと枚数表示とそのパートの品目が出る', async ({ page, context }) => {
    const items = manyItems(45);
    await seedState(page, '#/menu', { name: '居酒屋さくら', nameEn: 'Izakaya Sakura' }, { categories: TWO_CATS, items });
    const imgs = page.locator('.qr-panel img.qr-img');
    const count = Number(await page.locator('.qr-panel').getAttribute('data-parts'));
    expect(count).toBeGreaterThan(1);
    await expect(imgs).toHaveCount(count);
    await expect(page.getByTestId('split-note')).toContainText(`${count} 枚`);
    await expect(page.getByTestId('qr-count')).toHaveText(`QR ${count} 枚 ／ 最大 6 枚`);
    await expect(page.getByTestId('qr-count-warn')).toHaveCount(0);
    const seen: string[] = [];
    for (let i = 0; i < count; i++) {
      await expect(imgs.nth(i)).toHaveAttribute('src', /^data:image\/svg/);
      const url = await decodeQrElement(imgs.nth(i));
      expect(url, `QR ${i + 1}`).not.toBeNull();
      expect(url!.length).toBeLessThanOrEqual(1200);
      const v = await context.newPage();
      await v.goto(url! + '&l=en');
      await expect(v.locator('.v-part')).toHaveAttribute('data-part', `${i + 1}/${count}`);
      await expect(v.locator('.v-part')).toContainText(`part ${i + 1} of ${count}`);
      seen.push(...(await v.locator('.v-name-main').allTextContents()));
      await v.close();
    }
    // 全パートをつなぐと元の品目列（英語名）と一致する
    expect(seen).toEqual(items.map((it) => it.en));
  });
});
