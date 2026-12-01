import { expect, test } from '@playwright/test';
import { gotoFresh, seedState } from './helpers';

const items = [
  { ja: '親子丼', romaji: 'Oyakodon', en: 'Chicken and Egg Bowl', price: 900, allergens: ['egg', 'chicken', 'wheat'], pictograms: [], category: -1 },
  { ja: '冷奴', romaji: 'Hiyayakko', en: 'Chilled Tofu', price: 400, allergens: ['soybean'], pictograms: ['vegan', 'no-pork', 'no-alcohol'], category: -1 },
  { ja: 'だし巻き卵', romaji: 'Dashimaki', en: 'Rolled Omelette', price: 500, allergens: ['egg'], pictograms: [], category: -1 },
];

test.describe('食の多様性・アレルゲン強調', () => {
  test('閲覧ページで「卵」を選ぶと、卵を含む品目だけに印が付き、他に肯定的な印は付かない', async ({ page, context }) => {
    await seedState(page, '#/menu', { name: '食堂', nameEn: 'Shokudo' }, { items });
    const href = await page.getByTestId('open-viewer').first().getAttribute('href');
    const v = await context.newPage();
    await v.goto(href! + '&l=en');
    await expect(v.locator('.v-filter-note')).toContainText('may still contain trace amounts');
    await v.locator('.v-mine > summary').click();
    await v.locator('[data-mine=egg]').click();
    await expect(v.locator('[data-mine=egg]')).toHaveAttribute('aria-pressed', 'true');
    const hit = v.locator('.v-item[data-hit=true]');
    await expect(hit).toHaveCount(2);
    await expect(hit.nth(0)).toContainText('Contains: Egg');
    await expect(v.locator('.v-item').nth(1)).not.toHaveAttribute('data-hit', 'true');
    await expect(v.getByTestId('filter-summary')).toHaveText('Dishes marked with your selected allergens: 2 of 3');
    // 肯定的な印（安全・OK・チェックマーク）が存在しない
    const text = await v.locator('.viewer').innerText();
    for (const word of [/\bsafe\b/i, /\bOK\b/, /✓|✔|☑/, /安全/, /アレルゲンなし/, /allergen[- ]free/i]) expect(text).not.toMatch(word);
    // 「使っていません」の注記（no-pork / no-alcohol）
    await expect(v.locator('.v-item').nth(1).locator('.v-diet-note')).toContainText('shared cooking utensils');
    // 選択は端末に保存される
    await v.reload();
    await expect(v.locator('.v-item[data-hit=true]')).toHaveCount(2);
    // 解除
    await v.getByRole('button', { name: 'Clear' }).click();
    await expect(v.locator('.v-item[data-hit=true]')).toHaveCount(0);
  });

  test('作成画面に矛盾の注意が出る（保存は止めない）', async ({ page }) => {
    await gotoFresh(page, '#/menu');
    await page.getByTestId('add-item').click();
    const row = page.locator('.item-row').first();
    await row.locator('input[name=ja]').fill('オムレツ');
    await row.locator('input[data-allergen=egg]').check();
    await row.locator('input[data-pictogram=vegan]').check();
    await expect(row.getByTestId('item-warnings')).toContainText('動物性食材を使っていません');
    await expect(page.getByTestId('warn-count')).toContainText('1 件');
    await expect(page.locator('.qr-panel img.qr-img').first()).toBeVisible();
    await row.locator('input[data-pictogram=no-pork]').check();
    await expect(row.locator('.diet-note')).toContainText('揚げ油の共用');
  });
});
