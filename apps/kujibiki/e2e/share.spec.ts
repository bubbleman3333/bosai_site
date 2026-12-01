import { expect, test } from '@playwright/test';
import { fillRoster, NOW, open, tool, watchExternal } from './helpers.ts';

test('共有 URL: 名簿とツールの設定が別の端末でそのまま開ける（# は消える・外部通信なし）', async ({ page, browser }) => {
  await open(page);
  await tool(page, 'チーム分け');
  await fillRoster(page, '佐藤,女\n鈴木,男\n高橋,女\n田中,男\n伊藤,女\n渡辺,男');
  await page.getByRole('spinbutton', { name: 'チーム数' }).fill('3');
  await page.getByRole('spinbutton', { name: 'チーム数' }).blur();
  await page.getByLabel('一緒にしたくない組み合わせ（任意）').fill('佐藤-鈴木');
  await page.getByRole('button', { name: /共有/ }).click();
  const dlg = page.getByRole('dialog', { name: '共有 URL' });
  await expect(dlg).toContainText('名簿（6 人）');
  const url = await dlg.getByTestId('share-url').inputValue();
  expect(url).toMatch(/\/bosai_site\/kujibiki\/#k=1\.[A-Za-z0-9_-]+$/);
  expect(url).not.toContain('佐藤');
  await expect(dlg.getByRole('link', { name: 'LINE で送る' })).toHaveAttribute('href', /^https:\/\/line\.me\/R\/share\?text=/);
  await dlg.getByRole('button', { name: 'URL をコピー' }).click();

  // 別の端末（保存データなし）で開く
  const ctx = await browser.newContext();
  const external: string[] = [];
  watchExternal(ctx, external);
  const p2 = await ctx.newPage();
  await p2.clock.setFixedTime(NOW);
  await p2.goto(url);
  await expect(p2.getByRole('tab', { name: 'チーム分け' })).toHaveAttribute('aria-selected', 'true');
  await expect(p2.getByLabel('名簿（1 行に 1 人）')).toHaveValue('佐藤,女\n鈴木,男\n高橋,女\n田中,男\n伊藤,女\n渡辺,男');
  await expect(p2.getByRole('spinbutton', { name: 'チーム数' })).toHaveValue('3');
  await expect(p2.getByLabel('一緒にしたくない組み合わせ（任意）')).toHaveValue('佐藤-鈴木');
  await expect(p2.getByRole('status').filter({ hasText: '共有された名簿と設定を読み込みました' })).toBeVisible();
  await expect(p2).toHaveURL(/\/kujibiki\/$/);
  await p2.getByRole('button', { name: 'チームに分ける' }).click();
  await expect(p2.getByTestId('teams').locator('.team')).toHaveCount(3);
  expect(external).toEqual([]);
  await ctx.close();
});

test('共有 URL: ルーレットの項目・重み・色', async ({ page, browser }) => {
  await open(page);
  await page.getByText('まとめて入力・貼り付け').click();
  await page.getByLabel('項目をまとめて入力').fill('大吉*1\n吉*3\n凶');
  await page.getByRole('button', { name: 'この内容に置き換える' }).click();
  await page.getByLabel('1 番目の色').fill('#123456');
  await page.getByRole('button', { name: /共有/ }).click();
  const url = await page.getByTestId('share-url').inputValue();
  const ctx = await browser.newContext();
  const p2 = await ctx.newPage();
  await p2.goto(url);
  await expect(p2.locator('.item-row')).toHaveCount(3);
  await expect(p2.getByLabel('2 番目の項目')).toHaveValue('吉');
  await expect(p2.getByLabel('2 番目の重み')).toHaveValue('3');
  await expect(p2.getByLabel('1 番目の色')).toHaveValue('#123456');
  await ctx.close();
});

test('壊れた共有 URL は無視して普通に開く', async ({ page }) => {
  await page.goto('./#k=1.%%%');
  await expect(page.locator('#app')).toHaveAttribute('data-mounted', '');
  await expect(page.getByRole('tab', { name: 'ルーレット' })).toHaveAttribute('aria-selected', 'true');
});
