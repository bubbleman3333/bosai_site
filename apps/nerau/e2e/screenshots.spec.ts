import { test } from '@playwright/test';
import { open, tab } from './helpers.ts';

// README 用のスクリーンショット（docs/）。mobile プロジェクトだけで撮る（ビューポートは各テストで指定）
const DIR = 'docs';

test('スクリーンショット', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await open(page);
  await page.screenshot({ path: `${DIR}/screenshot-top.png` });
  await tab(page, '武器');
  await page.locator('.panel').screenshot({ path: `${DIR}/screenshot-weapons.png` });
  await page.emulateMedia({ colorScheme: 'dark' });
  await tab(page, '敵');
  await page.locator('.panel').screenshot({ path: `${DIR}/screenshot-enemies-dark.png` });
  await page.emulateMedia({ colorScheme: 'light' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('sumaho/');
  await page.screenshot({ path: `${DIR}/screenshot-mobile.png` });
});
