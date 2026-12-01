import { test, type Page } from '@playwright/test';
import { NOW, SAMPLE, seed, tab } from './helpers.ts';

// docs/ にスマホ幅のスクリーンショットを保存する（README 用）。写真は使わず、自作のイラスト（図形）だけ
const shot = (page: Page, name: string) => page.screenshot({ path: `docs/screenshot-${name}.png` });

test('スクリーンショット', async ({ page }) => {
  test.setTimeout(90_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install({ time: NOW });
  await seed(page, SAMPLE);
  await page.goto('./');
  const toApp = () => page.locator('#app').evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 8));
  await toApp();
  await shot(page, 'home');
  await tab(page, '年齢');
  await toApp();
  await shot(page, 'age');
  await tab(page, 'ごはん');
  await toApp();
  await shot(page, 'food');
  await tab(page, '記録');
  await toApp();
  await shot(page, 'weight');
  await tab(page, '予定');
  await toApp();
  await shot(page, 'care');
  await tab(page, 'もっと');
  await page.locator('[data-sub="flyer"]').click();
  await page.getByLabel('いなくなった場所').fill('みどり市 中央公園の近く');
  await page.getByLabel('連絡先（チラシに大きく出ます）').fill('090-0000-0000');
  await page.locator('.preview').scrollIntoViewIfNeeded();
  await shot(page, 'flyer');
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await tab(page, 'ホーム');
  await toApp();
  await shot(page, 'dark');
});
