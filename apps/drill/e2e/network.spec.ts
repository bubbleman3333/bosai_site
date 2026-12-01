import { expect, test } from '@playwright/test';
import { open, topic, watchExternal } from './helpers.ts';

test('外部への通信は 0 件（トップ・ランディング・採点・印刷・共有・規約）', async ({ page }) => {
  const ext: string[] = [];
  watchExternal(page, ext);
  await page.addInitScript(() => {
    window.print = () => {};
  });
  await open(page);
  for (const t of ['九九', '時計', 'お金', '分数', 'マス目']) await topic(page, t);
  await topic(page, 'たし算');
  await page.getByTestId('solve-start').click();
  await page.locator('input.ans-in').first().fill('1');
  await page.getByRole('button', { name: '答え合わせ' }).first().click();
  await page.getByRole('button', { name: 'プリントにもどる' }).click();
  await page.getByTestId('print').click();
  await page.getByTestId('print-go').click();
  await page.getByRole('button', { name: '🔗 共有' }).click();
  await page.keyboard.press('Escape');
  for (const p of ['tokei/', '3nensei/', 'kanji-masu/', 'terms/', 'privacy/']) await page.goto(p);
  await page.waitForLoadState('networkidle');
  expect(ext).toEqual([]);
});
