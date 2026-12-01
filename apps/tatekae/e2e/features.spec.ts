import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { addExpense, createGroup, openTab, transfers } from './helpers.ts';

test('電卓入力・カテゴリのワンタップ・最近のメモと金額', async ({ page }) => {
  await createGroup(page, '電卓', ['A', 'B']);
  await page.getByRole('button', { name: '立替を記録' }).click();
  await page.getByRole('radio', { name: /交通/ }).check();
  await expect(page.getByLabel('なにに払った？')).toHaveValue('交通');
  const amount = page.getByLabel('金額', { exact: true });
  await amount.fill('1200');
  await page.getByRole('button', { name: 'たす' }).click();
  await amount.press('End');
  await amount.pressSequentially('800');
  await expect(amount).toHaveValue('1200+800');
  await expect(page.locator('.calc-result')).toHaveText('= 2,000円');
  await page.getByRole('radio', { name: 'A', exact: true }).check();
  await page.getByRole('button', { name: '記録する' }).click();
  await expect(page.locator('.expense')).toContainText('2,000円');
  await expect(page.locator('.expense .cat-icon')).toHaveText('🚃');

  // 2 件目: 最近のメモ・金額のチップ
  await page.getByRole('button', { name: '立替を記録' }).click();
  await page.getByRole('group', { name: '最近の金額' }).getByRole('button', { name: '2,000円' }).click();
  await expect(amount).toHaveValue('2000');
  await page.getByRole('group', { name: '最近のメモ' }).getByRole('button', { name: '交通' }).click();
  await expect(page.getByRole('radio', { name: /交通/ })).toBeChecked();
  await page.getByRole('button', { name: '記録する' }).click();
  await expect(page.locator('.expense')).toHaveCount(2);
  await expect(page.locator('.day-h').first()).toContainText('4,000円');
});

test('元に戻す: 立替の削除・精算済み・グループの削除', async ({ page }) => {
  await createGroup(page, '戻す', ['A', 'B']);
  await addExpense(page, { memo: '昼', amount: '1000', payer: 'A' });
  await page.locator('.expense').first().click();
  await page.getByRole('button', { name: '削除' }).click();
  await expect(page.locator('.expense')).toHaveCount(0);
  await page.getByRole('button', { name: '元に戻す' }).click();
  await expect(page.locator('.expense')).toHaveCount(1);

  await openTab(page, '精算');
  await page.getByRole('button', { name: /精算済みにする/ }).click();
  await expect(page.locator('.done')).toBeVisible();
  await page.getByRole('button', { name: '元に戻す' }).click();
  expect(await transfers(page)).toEqual(['B→A 500円']);

  await openTab(page, '設定');
  await page.getByRole('button', { name: 'このグループを削除' }).click();
  await expect(page.locator('.group-card')).toHaveCount(0);
  await page.getByRole('button', { name: '元に戻す' }).click();
  await expect(page.locator('.group-card')).toHaveCount(1);
});

test('集計タブ: 収支・カテゴリ別・日ごと', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'サンプル（台湾旅行）で試してみる' }).click();
  await openTab(page, '集計');
  await expect(page.getByRole('heading', { name: 'メンバーごとの収支' })).toBeVisible();
  await expect(page.locator('.diverging li')).toHaveCount(4);
  await expect(page.locator('.diverging')).toContainText('+40,770円');
  const cats = page.getByRole('heading', { name: 'カテゴリ別の内訳' }).locator('..');
  await expect(cats).toContainText('宿泊');
  await expect(cats).toContainText('64,000円');
  await expect(cats).toContainText('食事');
  await expect(page.getByRole('heading', { name: '日ごとの支出' }).locator('..')).toContainText('4件');
});

test('送金メモのコピーと、精算結果の画像保存', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('./');
  await page.getByRole('button', { name: 'サンプル（台湾旅行）で試してみる' }).click();
  await page.getByRole('button', { name: 'けんからあおいへの送金メモをコピー' }).click();
  await expect(page.getByRole('status')).toContainText('送金メモをコピーしました');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('台湾旅行（サンプル） の精算 13,360円（けん→あおい）Tatekae');

  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: '画像で保存' }).click()]);
  expect(download.suggestedFilename()).toBe('tatekae-seisan.png');
  const png = readFileSync((await download.path())!);
  expect(png.subarray(1, 4).toString()).toBe('PNG');
  expect(png.length).toBeGreaterThan(10_000);
});

test('定期支出: 毎月くり返すにすると、翌月以降に自動で追加される', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-10-25T10:00:00+09:00'));
  await createGroup(page, 'シェアハウス', ['A', 'B']);
  await page.getByRole('button', { name: '立替を記録' }).click();
  await page.getByRole('radio', { name: /家賃・生活/ }).check();
  await page.getByLabel('なにに払った？').fill('家賃');
  await page.getByLabel('金額', { exact: true }).fill('120000');
  await page.getByRole('radio', { name: 'A', exact: true }).check();
  await page.getByRole('checkbox', { name: /毎月くり返す/ }).check();
  await page.getByRole('button', { name: '記録する' }).click();
  await expect(page.getByRole('status')).toContainText('毎月くり返します');
  await openTab(page, '設定');
  await expect(page.getByRole('heading', { name: '毎月の定期支出' }).locator('..')).toContainText('毎月 25 日 家賃');

  // 2 か月後に開く
  await page.clock.setFixedTime(new Date('2026-12-26T10:00:00+09:00'));
  await page.reload();
  await expect(page.getByRole('status')).toContainText('定期支出を 2 件追加しました');
  await openTab(page, '記録');
  await expect(page.locator('.expense')).toHaveCount(3);
  await expect(page.locator('.tag', { hasText: '毎月' })).toHaveCount(3);
});

test('グループの複製（メンバーと設定だけ）', async ({ page }) => {
  await createGroup(page, '11 月の家計', ['A', 'B']);
  await addExpense(page, { memo: '食費', amount: '5000', payer: 'B' });
  await openTab(page, '設定');
  await page.getByLabel('複製したグループの名前').fill('12 月の家計');
  await page.getByRole('button', { name: '複製', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: '12 月の家計' })).toBeVisible();
  await expect(page.getByText('まだ立替の記録がありません')).toBeVisible();
  await page.getByRole('link', { name: '‹ グループ一覧' }).click();
  await expect(page.locator('.group-card')).toHaveCount(2);
});

test('バックアップを保存して、別の端末で復元', async ({ page, browser }) => {
  await createGroup(page, 'バックアップ', ['A', 'B']);
  await addExpense(page, { memo: '夕食', amount: '3000', payer: 'A' });
  await page.getByRole('link', { name: '‹ グループ一覧' }).click();
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'バックアップを保存' }).click()]);
  const file = (await download.path())!;
  expect(JSON.parse(readFileSync(file, 'utf8')).app).toBe('tatekae-backup');

  const ctx = await browser.newContext();
  const other = await ctx.newPage();
  await other.goto('./');
  await other.getByLabel('ファイルから復元').setInputFiles(file);
  await expect(other.getByRole('status')).toContainText('復元しました（追加 1・更新 0）');
  await expect(other.locator('.group-card')).toContainText('バックアップ');
  // 壊れたファイル
  await other.getByLabel('ファイルから復元').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"app":"x"}') });
  await expect(other.getByRole('alert')).toContainText('バックアップファイルではありません');
  await ctx.close();
});

test('ダークモードの切り替え（再読みこみ・規約ページでも保たれる）', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('./');
  await page.getByLabel('画面の明るさ').selectOption('dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  const bg = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(await bg()).toBe('rgb(20, 26, 31)');
  await page.goto('terms/');
  expect(await bg()).toBe('rgb(20, 26, 31)');
  await page.goto('./');
  await page.getByLabel('画面の明るさ').selectOption('auto');
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', /./);
});

test('初回ガイド: 閉じると次からは出ない', async ({ page }) => {
  await page.goto('./');
  const guide = page.getByRole('complementary', { name: /はじめての方へ/ });
  await expect(guide).toBeVisible();
  await guide.getByRole('button', { name: '閉じる' }).click();
  await expect(guide).toBeHidden();
  await page.reload();
  await expect(page.getByRole('heading', { name: /はじめての方へ/ })).toHaveCount(0);
});
