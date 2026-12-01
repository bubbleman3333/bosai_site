import { expect, test } from '@playwright/test';
import { big, choose, field, fill, lineValue, openTool } from './helpers.ts';

test.describe('消費税', () => {
  test('税抜 → 税込・税率・端数処理を切り替えると即時に変わる', async ({ page }) => {
    await page.goto('./');
    await fill(page, '税抜の金額', '980');
    await expect(big(page)).toHaveText('1,078円');
    await choose(page, '8%（軽減）');
    await expect(big(page)).toHaveText('1,058円'); // 78.4 → 78
    await choose(page, '切り上げ');
    await expect(big(page)).toHaveText('1,059円');
    await choose(page, '税込 → 税抜');
    await expect(field(page, '税込の金額')).toBeVisible();
  });

  test('電卓入力（1200+800）とカンマ表示', async ({ page }) => {
    await page.goto('./');
    const f = field(page, '税抜の金額');
    await f.fill('1200+800');
    await expect(page.locator('.num-eval').first()).toHaveText('= 2,000円');
    await expect(big(page)).toHaveText('2,200円');
    await f.press('Enter');
    await expect(f).toHaveValue('2,000');
    await f.fill('3万');
    await f.blur();
    await expect(f).toHaveValue('30,000');
    await expect(big(page)).toHaveText('33,000円');
    await f.fill('1+');
    await expect(page.getByText('計算式を読み取れません')).toBeVisible();
    await f.fill('1000');
    await f.press('ArrowUp');
    await expect(f).toHaveValue('1,100');
  });

  test('税込 → 税抜: ちょうど一致する税抜価格がないときに知らせる', async ({ page }) => {
    await page.goto('./zeikomi-zeinuki/');
    await fill(page, '税込の金額', '1000');
    await expect(big(page)).toHaveText('910円');
    await expect(page.getByTestId('candidates')).toContainText('ちょうど税込 1,000円 になる税抜価格はありません');
    await choose(page, '四捨五入');
    await expect(big(page)).toHaveText('909円');
    await expect(page.getByTestId('candidates')).toContainText('909円');
  });

  test('複数品目（8%/10% 混在・インボイス）', async ({ page }) => {
    await page.goto('./invoice/');
    await expect(page.locator('.item-row')).toHaveCount(3);
    // おにぎり 150×2（8%）+ お茶 130（8%）= 430 → 34.4 → 34、ノート 220（10%）→ 22
    await expect(big(page)).toHaveText('706円');
    expect(await lineValue(page, '消費税 合計')).toBe('56円');
    await page.getByRole('button', { name: '品目を追加' }).click();
    await fill(page, '品目 4 の単価', '98');
    await expect(big(page)).toHaveText('813円'); // 10% 対象 318 → 31.8 → 31
    await page.getByRole('button', { name: '品目 1 を削除' }).click();
    await expect(page.locator('.item-row')).toHaveCount(3);
    await expect(page.getByTestId('peritem')).toContainText('インボイス');
  });
});

test('割引: 2 段階・ポイント・元値の逆算', async ({ page }) => {
  await page.goto('./waribiki/');
  await fill(page, '元の価格', '10000');
  await fill(page, '1 段目の割引（％オフ）', '30');
  await fill(page, '2 段目の割引（％オフ）', '10');
  await expect(big(page)).toHaveText('6,300円');
  await expect(page.getByTestId('naive')).toContainText('37%オフ');
  await fill(page, 'ポイント還元（任意）', '10');
  expect(await lineValue(page, '実質価格')).toBe('5,670円');
  await page.getByRole('radio', { name: '元値を逆算' }).check({ force: true });
  await page.locator('#sale').fill('700');
  await fill(page, '割引率', '30');
  await expect(big(page)).toHaveText('1,000円');
});

test('手取り: 年収・年齢（介護保険）・扶養で変わる', async ({ page }) => {
  await page.goto('./tedori/');
  await fill(page, '年収（額面・税込み）', '5000000');
  const t1 = await big(page).textContent();
  expect(t1).toMatch(/^39\d万/);
  await expect(page.locator('.result .line', { hasText: '介護保険料' })).toHaveCount(0);
  await page.getByLabel('年齢').selectOption('40to64');
  await expect(page.locator('.result .line', { hasText: '介護保険料' })).toHaveCount(1);
  const t2 = await big(page).textContent();
  expect(t2).not.toBe(t1);
  await page.getByText('配偶者控除の対象の配偶者がいる').click();
  await expect(big(page)).not.toHaveText(t2!);
  await expect(page.getByText('要確認').first()).toBeAttached();
  await expect(page.getByText(/概算です/).first()).toBeVisible();
});

test.describe('ローン', () => {
  test('返済額・返済表・繰上げ返済・CSV', async ({ page }) => {
    await page.goto('./loan/');
    await fill(page, '借入額', '3000万');
    await fill(page, '金利（年）', '1.5');
    await fill(page, '返済期間', '35');
    await expect(big(page)).toHaveText('91,855円');
    await expect(page.getByTestId('schedule').locator('tbody tr')).toHaveCount(35);
    await choose(page, '月ごと');
    await expect(page.getByTestId('schedule').locator('tbody tr')).toHaveCount(420);
    await expect(page.getByTestId('schedule').locator('tfoot')).toContainText('30,000,000');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('csv').click()]);
    const path = await dl.path();
    const fs = await import('node:fs');
    const csv = fs.readFileSync(path!, 'utf8');
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    const lines = csv.trim().split('\r\n');
    expect(lines).toHaveLength(421);
    const sum = lines.slice(1).reduce((a, l) => a + Number(l.split(',')[4]), 0);
    expect(sum).toBe(30_000_000);
    // 繰上げ返済
    await fill(page, '繰上げ返済する額', '300万');
    await fill(page, '何回目のあとに', '60');
    await expect(page.getByTestId('prepay-result')).toContainText('減る利息');
    await expect(page.getByTestId('prepay-result')).toContainText('短くなる期間');
    await choose(page, '返済額軽減型');
    await expect(page.getByTestId('prepay-result')).toContainText('繰上げ後の毎月の返済額');
  });

  test('借入可能額の逆算', async ({ page }) => {
    await page.goto('./kariire-kanougaku/');
    await fill(page, '毎月の返済額（予算）', '91855');
    await fill(page, '金利（年）', '1.5');
    await fill(page, '返済期間', '35');
    await expect(big(page)).toHaveText(/^(2,999万|3,000万)/);
    await choose(page, '年収と返済負担率');
    await fill(page, '年収（額面）', '500万');
    await expect(big(page)).toContainText('万');
  });
});

test('積立: グラフ・表・目標額から逆算', async ({ page }) => {
  await page.goto('./tsumitate/');
  await fill(page, '毎月の積立額', '30000');
  await fill(page, '想定利回り（年）', '0');
  await fill(page, '積立期間', '10');
  await expect(big(page)).toHaveText('360万円');
  await expect(page.locator('.chart svg path.fill-a')).toHaveCount(10);
  await page.getByText('年ごとの表を見る').click();
  await expect(page.getByTestId('savings-table').locator('tbody tr')).toHaveCount(10);
  await fill(page, '想定利回り（年）', '3');
  await expect(page.locator('.chart svg path.fill-b').first()).toBeAttached();
  await page.getByRole('radio', { name: '目標額から逆算' }).check({ force: true });
  await fill(page, '目標額', '1200000');
  await fill(page, '想定利回り（年）', '0');
  await fill(page, '積立期間', '10');
  await expect(big(page)).toHaveText('10,000円');
});

test('時給⇔月給・日割り', async ({ page }) => {
  await page.goto('./jikyu-gesshu/');
  await fill(page, '時給の額', '1200');
  await expect(big(page)).toHaveText('192,000円');
  expect(await lineValue(page, '年収')).toBe('2,304,000円');
  await page.goto('./hiwari/');
  await fill(page, '月額（家賃・給与・利用料など）', '80000');
  await field(page, '開始日').fill('2026-01-25');
  await field(page, '終了日（この日を含む）').fill('2026-02-03');
  // 1 月 7/31 → 18,064、2 月 3/28 → 8,571
  await expect(big(page)).toHaveText('26,635円');
});

test('％・単価比較・割り勘', async ({ page }) => {
  await page.goto('./percent/');
  await fill(page, 'A', '30');
  await fill(page, 'B（全体）', '120');
  await expect(big(page)).toHaveText('25%');
  await page.getByRole('radio', { name: '増減率' }).check({ force: true });
  await fill(page, 'A（前の値）', '80');
  await fill(page, 'B（後の値）', '100');
  await expect(big(page)).toHaveText('+25%');

  await page.goto('./tanka-hikaku/');
  await expect(big(page)).toHaveText('B');
  await fill(page, '商品 1 の価格', '150');
  await expect(big(page)).toHaveText('A');

  await page.goto('./warikan/');
  await fill(page, '合計金額', '10000');
  await fill(page, 'グループ 1 の人数', '3');
  await expect(big(page)).toHaveText('1 人 3,400円');
  await choose(page, '1 円単位でぴったり');
  await expect(big(page)).toHaveText('1 人 3,333円');
});

test('共有 URL: 条件が URL に入り、開くと同じ結果', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('./loan/');
  await fill(page, '借入額', '2000万');
  await fill(page, '金利（年）', '0.8');
  await expect(page).toHaveURL(/t=loan.*p=20000000/);
  const text = await big(page).textContent();
  await page.getByRole('button', { name: 'URL をコピー' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'URL をコピーしました' })).toBeVisible();
  const url = await page.evaluate(() => navigator.clipboard.readText());
  expect(url).toContain('p=20000000');
  const p2 = await context.newPage();
  await p2.goto(url);
  await expect(big(p2)).toHaveText(text!);
  await expect(p2.getByRole('tab', { name: /ローン返済/ })).toHaveAttribute('aria-selected', 'true');
  // トップのページでも t= のツールで開く
  await p2.goto(`./?t=warikan&total=9000&groups=${encodeURIComponent('全員~3~1')}`);
  await expect(big(p2)).toHaveText('1 人 3,000円');
});

test('コピー・履歴・ダークモード・文字サイズ・キーボード', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('./');
  await fill(page, '税抜の金額', '5000');
  await page.locator('.result [data-action="copy"]').click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('税込 5,500円');
  await page.getByRole('button', { name: /^履歴（/ }).click();
  await expect(page.getByRole('dialog')).toContainText('税抜 5,000円');
  await page.keyboard.press('Escape');
  // 別の条件 → 履歴から戻す
  await fill(page, '税抜の金額', '100');
  await page.getByRole('button', { name: /^履歴（/ }).click();
  await page.locator('.history-item').first().click();
  await expect(big(page)).toHaveText('5,500円');
  // 表示の設定
  await page.getByRole('button', { name: '表示の設定' }).click();
  await choose(page, 'ダーク');
  await choose(page, '大');
  await page.keyboard.press('Escape');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('html')).toHaveAttribute('data-font', 'l');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  // キーボード: Alt+3 で手取り、タブの上で → で次へ
  await page.keyboard.press('Alt+3');
  await expect(page.getByRole('tab', { name: /給与の手取り/ })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tab', { name: /給与の手取り/ })).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: /ローン返済/ })).toHaveAttribute('aria-selected', 'true');
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('?');
  await expect(page.getByRole('dialog', { name: 'キーボードショートカット' })).toBeVisible();
});

test('すべてのツールを切り替えてもエラーが出ない', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto('./');
  for (const name of ['割引・値引き', '給与の手取り', 'ローン返済', '積立・複利', '時給・月給・日割り', '％の計算', '単価比較', '割り勘', '年末の税金', '消費税']) {
    await openTool(page, name);
    await expect(big(page).first()).not.toHaveText('');
  }
  expect(errors).toEqual([]);
});
