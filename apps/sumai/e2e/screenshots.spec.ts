import { test, type Page } from '@playwright/test';
import { SAMPLE, fillYen, seed, tab } from './helpers.ts';

// docs/ にスマホ幅のスクリーンショットを保存する（README 用）
const shot = (page: Page, name: string) => page.screenshot({ path: `docs/screenshot-${name}.png` });

test('スクリーンショット', async ({ page }) => {
  test.setTimeout(90_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seed(page, SAMPLE);
  await page.goto('./');
  await fillYen(page, 'tedori', 210000);
  await fillYen(page, 'allowance', 0);
  const toApp = () => page.locator('#app').evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 8));
  await toApp();
  await shot(page, 'meyasu');
  await tab(page, '初期費用');
  await page.locator('#shoki-result').scrollIntoViewIfNeeded();
  await shot(page, 'shoki');
  await tab(page, '物件の比較');
  await toApp();
  await shot(page, 'hikaku');
  await tab(page, '引っ越し');
  await toApp();
  await shot(page, 'hikkoshi');
  await tab(page, '更新・退去');
  await fillYen(page, 'c-rent', 90000);
  await fillYen(page, 'c-kanri', 5000);
  await page.getByTestId('c-target').selectOption('c');
  await page.locator('#sumikae').scrollIntoViewIfNeeded();
  await shot(page, 'sumikae');
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await tab(page, '物件の比較');
  await toApp();
  await shot(page, 'dark');
});
