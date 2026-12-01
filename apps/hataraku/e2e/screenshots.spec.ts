import { test, type Page } from '@playwright/test';
import { SAMPLE, fixToday, seed, tab } from './helpers.ts';

// docs/ にスマホ幅のスクリーンショットを保存する（README 用）
const shot = (page: Page, name: string) => page.screenshot({ path: `docs/screenshot-${name}.png` });
const toEl = (page: Page, sel: string, dy = -8) => page.locator(sel).first().evaluate((el, d) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY + d), dy);

test('スクリーンショット', async ({ page }) => {
  test.setTimeout(90_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await fixToday(page);
  await seed(page, SAMPLE);
  await page.goto('./');
  await toEl(page, '#app');
  await shot(page, 'punch');
  await toEl(page, '#timecard');
  await shot(page, 'timecard');
  await toEl(page, '#month-summary');
  await shot(page, 'summary');
  await tab(page, '残業代');
  await toEl(page, '#zangyou-calc');
  await shot(page, 'zangyou');
  await tab(page, '有給');
  await toEl(page, '#zan');
  await shot(page, 'yuukyuu');
  await tab(page, '換算');
  await toEl(page, '#jougen');
  await shot(page, 'jougen');
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await tab(page, '勤務');
  await toEl(page, '#timecard');
  await shot(page, 'dark');
});
