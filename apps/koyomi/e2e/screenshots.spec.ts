import { test } from '@playwright/test';
import { addEvent, labelOf, layout, open, printSheets, tab } from './helpers.ts';

// README 用のスクリーンショット（docs/）
test('スクリーンショット', async ({ page }) => {
  test.setTimeout(90_000);
  await open(page);
  await page.screenshot({ path: 'docs/screenshot-mobile-top.png' });
  await tab(page, '予定');
  await page.getByTestId('tpl-gomi').click();
  await addEvent(page, { title: '参観日', kind: 'once', date: '2027-01-22' });
  await page.getByTestId('ev-list').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'docs/screenshot-mobile-events.png' });
  await page.setViewportSize({ width: 1280, height: 860 });
  await tab(page, 'レイアウト');
  await layout(page, '月間');
  await tab(page, '表示');
  await page.getByTestId('show-rokuyou').check();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: 'docs/screenshot-desktop-month.png' });
  await page.emulateMedia({ colorScheme: 'dark' });
  await tab(page, 'デザイン');
  await labelOf(page.getByTestId('themes'), '桜').click();
  await page.screenshot({ path: 'docs/screenshot-desktop-dark.png' });
  await page.emulateMedia({ colorScheme: 'light' });
  await tab(page, 'レイアウト');
  await layout(page, '年間');
  const sheets = await printSheets(page);
  await sheets.first().screenshot({ path: 'docs/print-year-a4.png' });
  await page.emulateMedia({ media: 'screen' });
  await layout(page, '月間');
  await (await printSheets(page)).first().screenshot({ path: 'docs/print-month-a4.png' });
  await page.emulateMedia({ media: 'screen' });
  await layout(page, '卓上');
  await page.getByTestId('fold').check();
  await (await printSheets(page)).first().screenshot({ path: 'docs/print-desk-fold.png' });
});
