import { test, type Page } from '@playwright/test';
import { SAMPLE, fillNum, fixToday, seed, tab } from './helpers.ts';

// docs/ にスマホ幅のスクリーンショットを保存する（README 用）
const shot = (page: Page, name: string) => page.screenshot({ path: `docs/screenshot-${name}.png` });

test('スクリーンショット', async ({ page }) => {
  test.setTimeout(90_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await fixToday(page);
  await seed(page, SAMPLE);
  await page.goto('./');
  const toApp = () => page.locator('#app').evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 8));
  await fillNum(page, 'g-km', 120);
  await fillNum(page, 'g-toll', 3600);
  await toApp();
  await shot(page, 'gas');
  await page.locator('#warikan').scrollIntoViewIfNeeded();
  await shot(page, 'warikan');
  await tab(page, '給油記録');
  await toApp();
  await shot(page, 'kyuuyu');
  await page.locator('#nenpi-summary').evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 8));
  await shot(page, 'nenpi');
  await tab(page, '税・維持費');
  await page.getByTestId('use-mycar').click();
  await page.locator('.toast').waitFor({ state: 'detached' });
  await page.locator('#iji-total').evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY + 360));
  await shot(page, 'iji');
  await tab(page, '比較・ローン');
  await page.locator('#loan .result').scrollIntoViewIfNeeded();
  await shot(page, 'loan');
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await tab(page, '給油記録');
  await page.locator('#nenpi-summary').evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 8));
  await shot(page, 'dark');
});
