import { expect, test } from '@playwright/test';
import { NOW, tab } from './helpers.ts';

// スマホ幅のスクリーンショットを docs/ に保存する（見た目の確認用。比較はしない）
test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });

test('スマホ幅のスクリーンショット', async ({ page, browser }) => {
  test.setTimeout(90_000);
  await page.clock.setFixedTime(NOW);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  await page.screenshot({ path: 'docs/screenshot-top.png' });
  await page.getByRole('button', { name: '＋ イベントを作る' }).click();
  for (const d of [18, 19, 25]) await page.getByRole('button', { name: new RegExp(`^12月${d}日`) }).click();
  await page.locator('.picker').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'docs/screenshot-create.png' });
  await page.getByRole('button', { name: 'やめる' }).click();
  await page.getByRole('button', { name: 'サンプルで試す' }).click();
  await expect(page.getByTestId('tally-table')).toBeVisible();
  await expect(page.locator('.toast.show')).toHaveCount(0, { timeout: 6000 });
  await page.screenshot({ path: 'docs/screenshot-tally.png', fullPage: true });
  await tab(page, '共有');
  const url = await page.getByTestId('share-url').inputValue();
  await page.screenshot({ path: 'docs/screenshot-share.png' });
  await tab(page, '取り込み');
  await page.screenshot({ path: 'docs/screenshot-import.png' });
  // 参加者の画面（別のブラウザ）
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const p = await ctx.newPage();
  await p.clock.setFixedTime(NOW);
  await p.goto(url);
  await p.getByLabel('お名前').fill('渡辺');
  await p.locator('.mark-row').first().scrollIntoViewIfNeeded();
  await p.getByRole('radio', { name: /: ○ 参加できる$/ }).first().check();
  await p.getByRole('radio', { name: /: △ 調整すれば$/ }).nth(1).check();
  await p.screenshot({ path: 'docs/screenshot-answer.png' });
  await p.getByRole('button', { name: 'すべて ○' }).click();
  await p.getByRole('button', { name: '回答する' }).click();
  await expect(p.getByTestId('answer-code')).toBeVisible();
  await p.screenshot({ path: 'docs/screenshot-answer-code.png' });
  await ctx.close();
  // ダーク
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await tab(page, '集計');
  await page.screenshot({ path: 'docs/screenshot-tally-dark.png' });
});
