import { expect, test } from '@playwright/test';
import { addExpense, createGroup, openTab, transfers } from './helpers.ts';

test.beforeEach(async ({ page }) => {
  page.on('dialog', (d) => d.accept());
});

test('グループ作成 → 立替（均等・比率・一部）→ 最少送金で精算 → 精算済み・取り消し', async ({ page }) => {
  await createGroup(page, '箱根旅行', ['あおい', 'けん', 'みさき']);
  await expect(page.getByText('まだ立替の記録がありません')).toBeVisible();

  await addExpense(page, { memo: 'ホテル', amount: '30,000', payer: 'あおい' });
  await addExpense(page, { memo: '夕食', amount: '9000', payer: 'けん', ratio: { あおい: '1', けん: '2', みさき: '0' } });
  await addExpense(page, { memo: 'おみやげ', amount: '1000', payer: 'みさき', only: ['けん', 'みさき'] });

  await expect(page.locator('.expense')).toHaveCount(3);
  await expect(page.locator('.group-sub')).toContainText('40,000円');

  await openTab(page, '精算');
  await expect(page.getByText('送金 2 回で精算が終わります')).toBeVisible();
  expect(await transfers(page)).toEqual(['けん→あおい 7,500円', 'みさき→あおい 9,500円']);

  // 収支表
  const row = page.getByRole('row', { name: /あおい/ });
  await expect(row).toContainText('受取 17,000円');

  // 精算済みにする → 残りは 1 件 → 取り消すと戻る
  await page.getByRole('button', { name: 'けんからあおいへ7,500円を精算済みにする' }).click();
  expect(await transfers(page)).toEqual(['みさき→あおい 9,500円']);
  await expect(page.getByRole('heading', { name: '精算済み' })).toBeVisible();
  await page.getByRole('button', { name: 'けんからあおいへの精算済みを取り消す' }).click();
  expect(await transfers(page)).toHaveLength(2);

  // 全部精算済みにすると完了表示
  await page.getByRole('button', { name: /けんからあおいへ.*精算済みにする/ }).click();
  await page.getByRole('button', { name: /みさきからあおいへ.*精算済みにする/ }).click();
  await expect(page.locator('.done')).toBeVisible();

  // 再読みこみしても残っている（localStorage）
  await page.reload();
  await expect(page.locator('.done')).toBeVisible();
  await page.getByRole('link', { name: '‹ グループ一覧' }).click();
  await expect(page.locator('.group-card')).toContainText('精算済み');
});

test('立替の編集と削除、入力エラー', async ({ page }) => {
  await createGroup(page, '飲み会', ['A', 'B']);
  await page.getByRole('button', { name: '立替を記録' }).click();
  await page.getByLabel('金額', { exact: true }).fill('10.5');
  await page.getByRole('button', { name: '記録する' }).click();
  await expect(page.getByRole('alert')).toContainText('金額を正しく入力してください（小数は使えません）');

  await page.getByLabel('金額', { exact: true }).fill('1000');
  await page.getByRole('button', { name: '全員はずす' }).click();
  await page.getByRole('button', { name: '記録する' }).click();
  await expect(page.getByRole('alert')).toContainText('対象のメンバーを 1 人以上選んでください');
  await page.getByRole('button', { name: '全員', exact: true }).click();

  // 金額指定で合計が合わない
  await page.getByRole('radio', { name: '金額指定' }).check();
  await page.getByLabel('A の金額').fill('300');
  await expect(page.getByText('あと 700円 足りません')).toBeVisible();
  await page.getByLabel('B の金額').fill('700');
  await expect(page.getByText('合計が総額と一致しています')).toBeVisible();
  await page.getByRole('button', { name: '記録する' }).click();

  await page.locator('.expense').first().click();
  await expect(page.getByRole('heading', { level: 1, name: '立替を編集' })).toBeVisible();
  await expect(page.getByLabel('B の金額')).toHaveValue('700');
  await page.getByLabel('なにに払った？').fill('二次会');
  await page.getByRole('button', { name: '更新する' }).click();
  await expect(page.locator('.expense')).toContainText('二次会');

  await page.locator('.expense').first().click();
  await page.getByRole('button', { name: '削除' }).click();
  await expect(page.getByText('まだ立替の記録がありません')).toBeVisible();
});

test('端数: 1,000 円を 3 人で割ると、立て替えた人が 1 円多く負担（設定で変更できる）', async ({ page }) => {
  await createGroup(page, '端数テスト', ['A', 'B', 'C']);
  await page.getByRole('button', { name: '立替を記録' }).click();
  await page.getByLabel('金額', { exact: true }).fill('1000');
  await page.getByRole('radio', { name: 'A', exact: true }).check();
  const preview = page.locator('.preview');
  await expect(preview).toContainText('A334円');
  await expect(preview).toContainText('B333円');
  await page.getByLabel('端数を負担する人').selectOption({ label: 'C' });
  await expect(preview).toContainText('C334円');
  await page.getByRole('button', { name: 'やめる' }).click();

  // 100 円単位
  await openTab(page, '設定');
  await page.getByLabel('1 人あたりの金額の単位').selectOption({ label: '100円単位' });
  await openTab(page, '記録');
  await page.getByRole('button', { name: '立替を記録' }).click();
  await page.getByLabel('金額', { exact: true }).fill('10000');
  await page.getByRole('radio', { name: 'A', exact: true }).check();
  await expect(preview).toContainText('A3,400円');
  await expect(preview).toContainText('B3,300円');
});

test('外貨: レートを設定してドルで記録すると円で精算', async ({ page }) => {
  await createGroup(page, 'ハワイ', ['A', 'B']);
  await openTab(page, '設定');
  await page.getByLabel('追加する通貨').selectOption('USD');
  await page.getByLabel(/1 単位あたりの/).fill('150');
  await page.getByRole('button', { name: '追加' }).nth(1).click();
  await expect(page.getByLabel('1 USD（米ドル）=')).toHaveValue('150');
  await openTab(page, '記録');
  await addExpense(page, { memo: 'レンタカー', amount: '80.50', currency: 'USD', payer: 'A' });
  await expect(page.locator('.expense')).toContainText('$80.50');
  await expect(page.locator('.expense')).toContainText('≈ 12,075円');
  await openTab(page, '精算');
  expect(await transfers(page)).toEqual(['B→A 6,037円']);
});

test('サンプルで試す → 精算画面が開く', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'サンプル（台湾旅行）で試してみる' }).click();
  await expect(page.getByRole('heading', { level: 1, name: '台湾旅行（サンプル）' })).toBeVisible();
  await expect(page.locator('.transfer').first()).toBeVisible();
});
