import { test, type Page } from '@playwright/test';

/** 見出しをタブの下（画面の上）に合わせる */
const toTop = (page: Page, sel: string) => page.locator(sel).evaluate((e) => { e.scrollIntoView({ block: 'start' }); window.scrollBy(0, -90); });
import { open, pick, tab } from './helpers.ts';

// README 用のスクリーンショット（docs/）。名前はすべて架空。モバイル幅で撮る
test('スクリーンショット', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page);
  await page.addStyleTag({ content: '.toast{display:none!important}' });
  await page.getByTestId('load-sample').click();
  await page.screenshot({ path: 'docs/screenshot-guests.png' });
  await tab(page, '席の配置');
  await page.getByTestId('auto-run').click();
  await toTop(page, '#map-h');
  await page.screenshot({ path: 'docs/screenshot-seating.png' });
  await tab(page, '印刷・デザイン');
  await page.getByTestId('c-groom').fill('青葉 翔太');
  await page.getByTestId('c-bride').fill('白石 美咲');
  await toTop(page, '#prev-h');
  await page.screenshot({ path: 'docs/screenshot-print.png' });
  await page.emulateMedia({ media: 'print' });
  await page.locator('#print-root .page').nth(1).screenshot({ path: 'docs/print-a3-inside.png' });
  await page.locator('#print-root .page').nth(0).screenshot({ path: 'docs/print-a3-cover.png' });
  await page.emulateMedia({ media: 'screen' });
  await pick(page, '印刷するもの', '席札');
  await page.emulateMedia({ media: 'print' });
  await page.locator('#print-root .page').first().screenshot({ path: 'docs/print-sekifuda.png' });
  await page.emulateMedia({ media: 'screen' });
  await pick(page, '印刷するもの', '受付名簿');
  await page.emulateMedia({ media: 'print' });
  await page.locator('#print-root .page').first().screenshot({ path: 'docs/print-meibo.png' });
  await page.emulateMedia({ media: 'screen', colorScheme: 'dark' });
  await page.setViewportSize({ width: 1280, height: 860 });
  await open(page, 'kamiza/');
  await page.screenshot({ path: 'docs/screenshot-desktop-dark.png' });
});
