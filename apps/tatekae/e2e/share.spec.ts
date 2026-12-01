import { expect, test } from '@playwright/test';
import { addExpense, createGroup, openTab, transfers } from './helpers.ts';

test('共有 URL から別の端末に取り込み、同じ精算結果になる。再取り込みは上書き', async ({ page, browser }) => {
  await createGroup(page, '忘年会', ['ゆう', 'りん', 'そら']);
  await addExpense(page, { memo: '会費', amount: '12000', payer: 'ゆう' });
  await addExpense(page, { memo: 'タクシー', amount: '3000', payer: 'りん', only: ['りん', 'そら'] });
  await openTab(page, '精算');
  const expected = await transfers(page);
  expect(expected.length).toBeGreaterThan(0);

  // 共有文と LINE のリンク
  await expect(page.locator('.share-preview')).toContainText('【忘年会】の精算（Tatekae）');
  const url = await page.getByTestId('share-url').inputValue();
  expect(url).toMatch(/\/bosai_site\/tatekae\/#import=[A-Za-z0-9_-]+$/);
  const line = await page.getByRole('link', { name: 'LINE で送る' }).getAttribute('href');
  expect(line).toContain('https://line.me/R/share?text=');
  expect(decodeURIComponent(line!.split('text=')[1])).toContain(url);

  // 別の端末（新しいコンテキスト）で開く
  const ctx = await browser.newContext();
  const other = await ctx.newPage();
  await other.goto(url);
  const dialog = other.getByRole('dialog', { name: '共有されたグループを取り込みますか？' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('ゆう、りん、そら');
  await expect(dialog).toContainText('2件・合計 15,000円');
  await dialog.getByRole('button', { name: '取り込む' }).click();
  await expect(other.getByRole('heading', { level: 1, name: '忘年会' })).toBeVisible();
  expect(new URL(other.url()).hash).toBe('');
  expect(await transfers(other)).toEqual(expected);

  // 元の端末で精算済みにして再共有 → 取り込み側で上書き
  await page.getByRole('button', { name: /精算済みにする/ }).first().click();
  await expect(page.getByTestId('share-url')).not.toHaveValue(url);
  const url2 = await page.getByTestId('share-url').inputValue();
  await other.goto(url2);
  const d2 = other.getByRole('dialog');
  await expect(d2).toContainText('同じグループです');
  await d2.getByRole('button', { name: '上書きして取り込む' }).click();
  expect(await transfers(other)).toEqual(expected.slice(1));
  await other.getByRole('link', { name: '‹ グループ一覧' }).click();
  await expect(other.locator('.group-card')).toHaveCount(1);
  await ctx.close();
});

test('壊れた共有 URL はエラーを出して、アプリは使える', async ({ page }) => {
  await page.goto('./#import=AAAAbroken');
  await expect(page.getByRole('alert')).toContainText('共有データを読みこめませんでした');
  await expect(page.getByLabel('グループ名', { exact: true })).toBeVisible();
});
