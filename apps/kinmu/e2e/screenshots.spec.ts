import { test, type Page } from '@playwright/test';
import { cell, generate, open, tab } from './helpers.ts';

// README 用のスクリーンショットを docs/ に保存する（人が見るので 2 倍の解像度）
test.use({ deviceScaleFactor: 2 });

/** お知らせ（トースト）を消してから撮る */
const quiet = (page: Page) => page.addStyleTag({ content: '.toast{display:none!important}' });

test('スクリーンショット（パソコン）', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1360, height: 900 });
  await open(page, 'kaigo/');
  await generate(page);
  await quiet(page);
  await tab(page, 'シフト表');
  await cell(page, 1, 8).click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'docs/screenshot-grid.png' });
  await tab(page, '自動作成');
  await page.screenshot({ path: 'docs/screenshot-auto.png' });
  await tab(page, '集計');
  await page.screenshot({ path: 'docs/screenshot-summary.png' });
  await tab(page, '印刷・出力');
  await page.screenshot({ path: 'docs/screenshot-print.png' });
  await page.emulateMedia({ colorScheme: 'dark' });
  await tab(page, 'シフト表');
  await page.screenshot({ path: 'docs/screenshot-dark.png' });
});

test('スクリーンショット（スマホ・希望休の受付）', async ({ page, context }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, 'inshoku/');
  await generate(page);
  await tab(page, 'シフト表');
  await quiet(page);
  await page.getByRole('radio', { name: '週間' }).click();
  await page.evaluate(() => window.scrollTo(0, document.querySelector('.grid-head')!.getBoundingClientRect().top + window.scrollY - 8));
  await page.screenshot({ path: 'docs/screenshot-mobile.png' });
  await tab(page, '希望休');
  await page.getByRole('button', { name: '受付 URL を作る' }).click();
  const url = await page.getByLabel('受付 URL', { exact: true }).inputValue();
  const staff = await context.newPage();
  await staff.setViewportSize({ width: 390, height: 844 });
  await staff.goto(url);
  await staff.getByRole('combobox', { name: 'あなたの名前' }).selectOption('佐藤');
  for (const d of [8, 9, 22]) await staff.getByRole('button', { name: new RegExp(`^1月\\s*${d}\\s*日`) }).click();
  await staff.getByRole('heading', { name: /希望を出す/ }).scrollIntoViewIfNeeded();
  await staff.screenshot({ path: 'docs/screenshot-kibou.png', fullPage: true });
});
