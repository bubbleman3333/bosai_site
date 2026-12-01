import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { NOW, makeWeek, tab } from './helpers.ts';

async function check(page: Page, label: string) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(r.violations.map((v) => `${label}: ${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

for (const scheme of ['light', 'dark'] as const) {
  test(`axe（${scheme}）: 全画面・ダイアログ・ランディング・規約`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await page.clock.install({ time: NOW });
    await page.goto('./');
    await check(page, '換算（スプーン）');
    for (const m of ['人数', '型', 'レンジ', 'オーブン']) {
      await page.getByTestId('conv-mode').getByRole('button', { name: m }).click();
      await check(page, `換算（${m}）`);
    }
    await tab(page, '献立');
    await check(page, '献立（空）');
    await makeWeek(page, 321);
    await check(page, '献立');
    await page.getByTestId('main-0').locator('.dish-title').click();
    await check(page, 'レシピの詳細');
    await page.keyboard.press('Escape');
    await tab(page, '買い物');
    await page.getByTestId('shop-list').locator('li.shop-item label').first().click();
    await page.locator('details.excluded summary').click();
    await check(page, '買い物');
    await tab(page, 'レシピ');
    await check(page, 'レシピ');
    await page.getByTestId('add-recipe').click();
    await check(page, 'レシピの追加');
    await page.keyboard.press('Escape');
    await tab(page, '冷蔵庫');
    await page.getByTestId('stock-name').fill('牛乳');
    await page.getByTestId('stock-date').fill('2026-12-08');
    await page.getByTestId('stock-add').click();
    await page.getByTestId('keep-guide').locator('summary').click();
    await check(page, '冷蔵庫');
    await tab(page, '設定');
    await check(page, '設定');
    for (const p of ['oosaji-gram/', 'satou/', 'kondate-1shuukan/', 'tsukurioki/', 'kaimono-list/', 'renji-watt/', 'terms/', 'privacy/']) {
      await page.goto(p);
      await check(page, p);
    }
  });
}
