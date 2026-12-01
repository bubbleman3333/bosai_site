import { expect, test, type Page } from '@playwright/test';
import { NOW, makeWeek, tab } from './helpers.ts';

// docs/ にスマホ幅のスクリーンショットを保存する（README 用）
const shot = (page: Page, name: string) => page.screenshot({ path: `docs/screenshot-${name}.png` });
const toApp = (page: Page) => page.locator('#app').evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 4));

test('スクリーンショット', async ({ page }) => {
  test.setTimeout(90_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install({ time: NOW });
  await page.goto('oosaji-gram/');
  await page.getByTestId('conv-amount').fill('1と1/2');
  await toApp(page);
  await shot(page, 'convert');
  await page.getByTestId('conv-mode').getByRole('button', { name: '人数' }).click();
  await toApp(page);
  await shot(page, 'people');
  await makeWeek(page, 2026);
  await page.locator('details.opts-box summary').click();
  await page.waitForTimeout(4000);
  await toApp(page);
  await shot(page, 'menu');
  await tab(page, '買い物');
  await page.getByTestId('shop-list').locator('li.shop-item label').nth(0).click();
  await page.getByTestId('shop-list').locator('li.shop-item label').nth(2).click();
  await toApp(page);
  await shot(page, 'shop');
  await tab(page, '献立');
  await page.getByTestId('main-0').locator('.dish-title').click();
  await expect(page.locator('#recipe-modal')).toBeVisible();
  await shot(page, 'recipe');
  await page.keyboard.press('Escape');
  await tab(page, '冷蔵庫');
  for (const [n, d] of [['牛乳', '2026-12-12'], ['鶏もも肉', '2026-12-08'], ['豆腐', '2026-12-07']]) {
    await page.getByTestId('stock-name').fill(n);
    await page.getByTestId('stock-date').fill(d);
    await page.getByTestId('stock-add').click();
  }
  await page.locator('.stock-list').scrollIntoViewIfNeeded();
  await shot(page, 'fridge');
  await page.goto('tsukurioki/');
  await page.locator('.seo table.quick').first().scrollIntoViewIfNeeded();
  await shot(page, 'landing');
  await page.goto('./');
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await tab(page, '献立');
  await toApp(page);
  await shot(page, 'dark');
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 794, height: 1123 });
  await page.emulateMedia({ media: 'print' });
  await page.screenshot({ path: 'docs/screenshot-print.png', fullPage: true });
});
