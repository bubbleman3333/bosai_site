import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { tab, watchExternal } from './helpers.ts';

test.beforeEach(async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('#app')).toHaveAttribute('data-mounted', '');
});

test('計算: 手数料・送料・手取り・利益・利益率、3 サービス比較、赤字', async ({ page }) => {
  await page.getByLabel('販売価格').fill('3,000');
  await page.getByLabel('仕入れ値・材料費').fill('１０００');
  await page.getByLabel('配送方法（送料）').selectOption('mercari-nekopos');
  await expect(page.getByTestId('payout')).toHaveText('¥2,490');
  await expect(page.getByTestId('fee')).toHaveText('−¥300');
  await expect(page.getByTestId('profit')).toHaveText('¥1,490');
  await expect(page.getByTestId('margin')).toHaveText('49.7%');
  await expect(page.locator('.ship-info .badge-warn')).toHaveText('要確認');
  const cmp = page.getByTestId('compare');
  await expect(cmp.locator('tr[data-pf=yahoo]')).toHaveClass(/best/);
  await expect(cmp.locator('tr[data-pf=yahoo] td').nth(2)).toContainText('¥2,650');
  // 着払い
  await page.getByRole('radio', { name: /着払い（購入者）/ }).click();
  await expect(page.getByTestId('payout')).toHaveText('¥2,700');
  // 増減ボタン・赤字
  await page.getByRole('radio', { name: /送料込み（出品者）/ }).click();
  await page.getByLabel('販売価格').fill('1000');
  await page.getByRole('button', { name: '+100' }).click();
  await expect(page.getByLabel('販売価格')).toHaveValue('1100');
  await page.getByLabel('販売価格').fill('500');
  await expect(page.getByTestId('loss')).toContainText('赤字');
  await page.getByLabel('販売価格').fill('abc');
  await expect(page.getByText('半角・全角の数字で入れてください（0 以上）')).toBeVisible();
});

test('ラクマの料率を選ぶと保存され、出品先を変えると配送方法も読みかえる', async ({ page }) => {
  await page.getByLabel('販売価格').fill('2000');
  await page.getByLabel('配送方法（送料）').selectOption('mercari-compact');
  await page.getByRole('radio', { name: /楽天ラクマ/ }).click();
  await expect(page.getByLabel('配送方法（送料）')).toHaveValue('rakuma-compact');
  await page.getByLabel('ラクマの料率（販売実績で変わります）').selectOption('45');
  await expect(page.getByTestId('fee')).toHaveText('−¥90');
  await page.reload();
  await expect(page.getByTestId('fee')).toHaveText('−¥90');
  await expect(page.getByLabel('販売価格')).toHaveValue('2000');
});

test('共有 URL: 別のブラウザで開くと同じ条件。外部通信 0 件', async ({ page, browser, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.getByLabel('販売価格').fill('4500');
  await page.getByLabel('仕入れ値・材料費').fill('1200');
  await page.getByRole('radio', { name: /Yahoo!フリマ/ }).click();
  await page.getByLabel('配送方法（送料）').selectOption('yahoo-compact');
  await page.getByRole('button', { name: 'URL をコピー' }).click();
  await expect(page.locator('.toast')).toContainText('URL をコピーしました');
  const url = await page.evaluate(() => navigator.clipboard.readText());
  expect(url).toContain('#v=calc&pf=yahoo&price=4500&cost=1200');
  const ctx2 = await browser.newContext();
  const ext: string[] = [];
  watchExternal(ctx2, ext);
  const p2 = await ctx2.newPage();
  await p2.goto(url);
  await expect(p2.getByLabel('販売価格')).toHaveValue('4500');
  await expect(p2.getByRole('radio', { name: /Yahoo!フリマ/ })).toBeChecked();
  await expect(p2.getByTestId('payout')).toHaveText('¥3,755'); // 4500 − 225 − 520
  expect(ext).toEqual([]);
  await ctx2.close();
});

test('逆算: 目標利益と利益率から 3 サービスの最低価格。この価格で計算', async ({ page }) => {
  await tab(page, '逆算');
  await page.getByLabel('目標の利益（円）').fill('1000');
  await page.getByLabel('仕入れ値・材料費').fill('1000');
  await page.getByLabel('配送方法（送料）').selectOption('mercari-nekopos');
  // (1000 + 1000 + 210) / 0.9 = 2455.5… → 2456? 手数料切り捨てで 2455 → 245 → 利益 1000
  await expect(page.getByTestId('rev-mercari')).toHaveText('¥2,455');
  await expect(page.getByTestId('rev-yahoo')).toHaveText('¥2,315');
  await page.getByRole('radio', { name: /利益率（%）/ }).click();
  await page.getByLabel('目標の利益率（%）').fill('30');
  await expect(page.getByTestId('rev-mercari')).toHaveText('¥2,016');
  await page.locator('article[data-pf=mercari]').getByRole('button', { name: 'この価格で計算' }).click();
  await expect(page.getByRole('tab', { name: '手数料・利益' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByLabel('販売価格')).toHaveValue('2016');
  await expect(page.getByTestId('margin')).toHaveText('30.0%');
});

test('送料比較: 安い順・要確認・この送料で計算', async ({ page }) => {
  await page.getByLabel('販売価格').fill('2000');
  await tab(page, '送料');
  const rows = page.getByTestId('ship-table').locator('tbody tr');
  await expect(rows.first()).toContainText('ゆうパケットポストmini');
  await expect(rows.first().locator('.badge-warn')).toHaveText('要確認');
  await page.getByRole('radio', { name: /すべて/ }).click();
  await expect(rows).toHaveCount(25);
  await page.getByRole('button', { name: 'この送料で計算（Yahoo!フリマのネコポス）' }).click();
  await expect(page.getByLabel('配送方法（送料）')).toHaveValue('yahoo-nekopos');
  await expect(page.getByTestId('payout')).toHaveText('¥1,700');
});

test('値下げ: 黒字の下限・段階表・頼まれた価格', async ({ page }) => {
  await tab(page, '値下げ');
  await page.getByLabel('いまの販売価格').fill('3000');
  await page.getByLabel('仕入れ値・材料費').fill('1500');
  await page.getByLabel('配送方法（送料）').selectOption('mercari-takkyubin-60');
  await page.getByLabel('その他経費（梱包材・振込手数料など）').fill('30');
  await expect(page.getByTestId('floor-mercari')).toHaveText('¥2,533');
  await expect(page.getByTestId('floors')).toContainText('いまから −¥467');
  await expect(page.getByTestId('ladder').locator('tr.loss-row').first()).toBeVisible();
  await page.getByLabel('最低でも残したい利益（任意）').fill('300');
  await expect(page.getByTestId('floor-mercari')).toHaveText('¥2,866');
  await page.getByLabel('値下げを頼まれた価格（この価格なら？）').fill('2500');
  await expect(page.getByTestId('offer-result')).toContainText('赤字です');
});

test('まとめて計算: 行の追加・貼り付け・合計・CSV・保存', async ({ page }) => {
  await tab(page, 'まとめて');
  await page.getByLabel(/1 行に「商品名/).fill('ワンピース\t3,000\t1000\t210\n本,500,400,175,0,Yahoo');
  await page.getByRole('button', { name: '取り込む' }).click();
  await expect(page.locator('.toast')).toContainText('2 行を取り込みました');
  await expect(page.getByTestId('batch-profit')).toHaveText('¥1,390');
  await page.getByRole('button', { name: '＋ 行を追加' }).click();
  await page.getByLabel('3 行目の商品名').fill('帽子');
  await page.getByLabel('3 行目の販売価格').fill('2000');
  await expect(page.getByTestId('batch-profit')).toHaveText('¥3,190');
  const dl = page.waitForEvent('download');
  await page.getByRole('button', { name: 'CSV で保存' }).click();
  const file = await (await dl).path();
  const csv = readFileSync(file, 'utf8');
  expect(csv).toContain('ワンピース,メルカリ,3000,300,210,2490,1000,0,1490,49.7%');
  expect(csv).toContain('帽子');
  await page.getByLabel('2 行目の商品を削除').click();
  await expect(page.getByTestId('batch-profit')).toHaveText('¥3,290');
  await page.reload();
  await expect(page.getByTestId('batch-profit')).toHaveText('¥3,290');
  await page.getByRole('button', { name: '表を空にする' }).click();
  await page.getByRole('button', { name: '消す', exact: true }).click();
  await expect(page.getByTestId('batch-totals')).toContainText('¥0');
});

test('履歴: 保存・しぼりこみ・計算に戻す・CSV・削除', async ({ page }) => {
  await page.getByLabel('販売価格').fill('3000');
  await page.getByLabel('仕入れ値・材料費').fill('1000');
  await page.getByLabel('メモ（商品名など）').fill('ワンピース');
  await page.getByRole('button', { name: '履歴に保存' }).click();
  await page.getByLabel('販売価格').fill('800');
  await page.getByLabel('メモ（商品名など）').fill('文庫本');
  await page.getByRole('button', { name: '履歴に保存' }).click();
  await tab(page, '履歴');
  await expect(page.getByTestId('history').locator('li')).toHaveCount(2);
  await page.getByLabel('メモ・出品先でしぼりこむ').fill('ワンピ');
  await expect(page.getByTestId('history').locator('li')).toHaveCount(1);
  const dl = page.waitForEvent('download');
  await page.getByRole('button', { name: 'CSV で保存' }).click();
  expect(readFileSync(await (await dl).path(), 'utf8')).toContain('ワンピース');
  await page.getByRole('button', { name: 'ワンピースを計算に戻す' }).click();
  await expect(page.getByLabel('販売価格')).toHaveValue('3000');
  await expect(page.getByTestId('profit')).toHaveText('¥1,700');
  await tab(page, '履歴');
  await page.getByRole('button', { name: '履歴をすべて消す' }).click();
  await page.getByRole('button', { name: '消す', exact: true }).click();
  await expect(page.getByText('「計算」タブの「履歴に保存」で')).toBeVisible();
});

test('設定: 送料を直すと要確認が外れて計算に使われる・料率・初期値に戻す', async ({ page }) => {
  await tab(page, '設定');
  const neko = page.getByLabel('ネコポス（らくらくメルカリ便）の送料');
  await neko.fill('230');
  await neko.blur();
  await expect(page.getByRole('row', { name: /ネコポス/ }).locator('.badge-ok')).toHaveText('確認済み');
  await page.getByLabel('Yahoo!フリマの料率').selectOption('80');
  await tab(page, '手数料・利益');
  await page.getByLabel('販売価格').fill('1000');
  await page.getByLabel('配送方法（送料）').selectOption('mercari-nekopos');
  await expect(page.getByTestId('shipping-used')).toHaveText('−¥230');
  await expect(page.getByTestId('compare').locator('tr[data-pf=yahoo] td').first()).toHaveText('¥80');
  await tab(page, '設定');
  await page.getByRole('button', { name: '料率・送料を初期値に戻す' }).click();
  await tab(page, '手数料・利益');
  await expect(page.getByTestId('shipping-used')).toHaveText('−¥210');
});

test('キーボード: / で価格へ、Alt+数字でタブ、矢印でタブ移動、? で一覧、D でダーク', async ({ page }) => {
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('Alt+3');
  await expect(page.getByRole('tab', { name: /送料/ })).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: /値下げ/ })).toHaveAttribute('aria-selected', 'true');
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('/');
  await expect(page.getByLabel('販売価格')).toBeFocused();
  await page.keyboard.type('1200');
  await expect(page.getByTestId('payout')).toHaveText('¥1,080');
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('?');
  await expect(page.getByRole('dialog', { name: 'キーボード操作' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.keyboard.press('d');
  const t = await page.evaluate(() => document.documentElement.dataset.theme);
  expect(['dark', 'light']).toContain(t);
  await page.reload();
  expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe(t);
});

test('スマホ幅で横にはみ出さない（全タブ）', async ({ page }) => {
  await page.getByLabel('販売価格').fill('3000');
  for (const t of ['逆算', '送料', '値下げ', 'まとめて', '履歴', '設定', '手数料・利益']) {
    await tab(page, t);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(over, t).toBeLessThanOrEqual(0);
  }
});

test('Chrome 拡張は「近日公開」と表示', async ({ page }) => {
  await expect(page.getByTestId('ext-soon')).toHaveText('近日公開');
  await expect(page.getByRole('heading', { name: /Chrome 拡張版 Tedori（近日公開）/ })).toBeVisible();
});
