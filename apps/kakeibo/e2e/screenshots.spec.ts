import { test, type Page } from '@playwright/test';
import { NOW, SAMPLE, seed, tab } from './helpers.ts';

// docs/ にスマホ幅のスクリーンショットを保存する（README 用）
const shot = (page: Page, name: string) => page.screenshot({ path: `docs/screenshot-${name}.png` });

test('スクリーンショット', async ({ page }) => {
  test.setTimeout(90_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install({ time: NOW });
  await seed(page, SAMPLE);
  await page.goto('./');
  await page.locator('.keypad [data-key="1"]').click();
  await page.locator('.keypad [data-key="2"]').click();
  await page.locator('.keypad [data-key="8"]').click();
  await page.locator('.keypad [data-key="0"]').click();
  const toApp = () => page.locator('#app').evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 8));
  await toApp();
  await shot(page, 'top');
  await tab(page, 'カレンダー');
  await shot(page, 'calendar');
  await tab(page, 'グラフ');
  await shot(page, 'graph');
  await tab(page, '予算');
  await page.locator('#cat-budget').scrollIntoViewIfNeeded();
  await shot(page, 'budget');
  await tab(page, '設定');
  await page.getByTestId('csv-file').setInputFiles({ name: 'm.csv', mimeType: 'text/csv', buffer: Buffer.from('ご利用日,ご利用店名,ご利用金額\n2026/12/03,イオン,3200\n2026/12/04,NETFLIX.COM,1590\n2026/12/05,スターバックス,650\n') });
  await page.locator('#csv').scrollIntoViewIfNeeded();
  await shot(page, 'csv');
  await tab(page, '記帳');
  await page.locator('#habit').scrollIntoViewIfNeeded();
  await shot(page, 'habit');
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await toApp();
  await shot(page, 'dark');
});
