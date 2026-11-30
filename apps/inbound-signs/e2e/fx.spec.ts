import { expect, test } from '@playwright/test';
import { seedState } from './helpers';

test('通貨のレートを設定 → 閲覧ページに参考額と注記、通貨の切り替えで金額が変わる。印刷物には出ない', async ({ page, context }) => {
  await seedState(page, '#/menu', { name: '食堂', nameEn: 'Shokudo' }, {
    items: [
      { ja: 'ラーメン', romaji: 'Ramen', en: 'Ramen', price: 1000, allergens: ['wheat'], pictograms: [], category: -1 },
      { ja: 'お冷', romaji: 'Ohiya', en: 'Water', price: null, allergens: [], pictograms: [], category: -1 },
    ],
  });
  await page.locator('details.fx-editor > summary').click();
  await page.getByTestId('add-currency').click();
  await page.locator('[data-fx=USD] input').fill('155');
  await page.getByTestId('add-currency').click();
  const second = page.locator('.fx-row').nth(1);
  await second.locator('select').selectOption('KRW');
  await second.locator('input').fill('0.108');
  await page.locator('input[name=fx-asof]').fill('2026-11-30');
  // 印刷物には換算額を出さない
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.menu-sheet')).not.toContainText('≈');
  await page.emulateMedia({ media: 'screen' });

  const href = await page.getByTestId('open-viewer').first().getAttribute('href');
  const v = await context.newPage();
  await v.goto(href! + '&l=en');
  await expect(v.getByTestId('fx-note')).toHaveText("Approximate amount based on the shop's exchange rate as of 2026-11-30. Payment is in Japanese yen.");
  const fx = v.locator('.v-item').first().locator('.v-fx');
  await expect(fx).toHaveText('≈ $6.45');
  await v.locator('[data-currency=KRW]').click();
  await expect(fx).toHaveText('≈ ₩9,259');
  // 価格なしの品目には換算を出さない
  await expect(v.locator('.v-item').nth(1).locator('.v-fx')).toHaveCount(0);
  // 韓国語にすると既定は KRW（明示的に選んだ通貨がなければ）
  const k = await context.newPage();
  await k.goto(href! + '&l=ko');
  await expect(k.locator('.v-item').first().locator('.v-fx')).toHaveText('≈ ₩9,259');
});
