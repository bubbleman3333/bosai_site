import { expect, test, type Page } from '@playwright/test';
import { NOW, row, tab, tick } from './helpers.ts';

// docs/ にスマホ幅のスクリーンショットを保存する（README 用）
const shot = (page: Page, name: string) => page.screenshot({ path: `docs/screenshot-${name}.png` });
const toApp = (page: Page) => page.locator('#app').evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 4));

test('スクリーンショット', async ({ page }) => {
  test.setTimeout(90_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install({ time: NOW });
  await page.goto('ryokou/');
  await page.getByRole('button', { name: '大人を増やす' }).click();
  await page.getByRole('button', { name: '子どもを増やす' }).click();
  await page.locator('#cond').scrollIntoViewIfNeeded();
  await page.locator('#cond').evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 8));
  await shot(page, 'make');
  await page.getByTestId('create').click();
  for (const n of ['財布（現金・カード）', '身分証・保険証（マイナ保険証）', 'スマホ']) await tick(page, n);
  await row(page, '家の鍵').getByRole('button', { name: /毎回忘れる物にする/ }).click();
  await page.waitForTimeout(4000);
  await toApp(page);
  await shot(page, 'check');
  await page.getByTestId('share').click();
  await expect(page.getByTestId('share-url')).not.toHaveValue('');
  await shot(page, 'share');
  await page.keyboard.press('Escape');
  await tab(page, 'つくる');
  await page.getByTestId('tpl-grid').locator('[data-tpl="hikkoshi"]').click();
  await page.locator('#c-date').fill('2027-01-20');
  await page.getByTestId('create').click();
  await page.getByTestId('sort').selectOption('due');
  await page.waitForTimeout(4000);
  await toApp(page);
  await shot(page, 'todo');
  await page.goto('bousai/');
  await page.locator('.static-list').scrollIntoViewIfNeeded();
  await shot(page, 'landing');
  await page.goto('./');
  await tab(page, 'マイリスト');
  await toApp(page);
  await shot(page, 'mine');
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await tab(page, 'チェック');
  await toApp(page);
  await shot(page, 'dark');
});
