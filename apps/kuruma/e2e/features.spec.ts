import { expect, test } from '@playwright/test';
import { SAMPLE, fillNum, fixToday, seed, stored, tab, watchExternal } from './helpers.ts';

let external: string[] = [];
test.beforeEach(async ({ page }) => {
  external = [];
  watchExternal(page, external);
  await fixToday(page);
});
test.afterEach(() => {
  // 入力内容を含め、外部への通信は 0 件
  expect(external).toEqual([]);
});

test.describe('ガソリン代 → 割り勘', () => {
  test('距離・燃費・単価から往復のガソリン代、高速代を足して 3 人で割り勘（端数は運転した人）', async ({ page }) => {
    await page.goto('./');
    await expect(page.getByRole('tab', { name: /ガソリン代/ })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByText('距離を入れると、ガソリン代が出ます。')).toBeVisible();
    await fillNum(page, 'g-km', 100);
    await fillNum(page, 'g-nenpi', 15);
    await fillNum(page, 'g-price', 165);
    // 往復 200km ÷ 15 × 165 = 2,200 円
    await expect(page.getByTestId('gas-total')).toHaveText('2,200円');
    await expect(page.getByTestId('gas-lines').locator('[data-line=perkm] td')).toHaveText('11.00円');
    await page.getByTestId('g-trip').getByRole('radio', { name: '片道だけ' }).check();
    await expect(page.getByTestId('gas-total')).toHaveText('1,100円');
    await page.getByTestId('g-trip').getByRole('radio', { name: '往復' }).check();
    await fillNum(page, 'g-toll', 7800);
    await expect(page.getByTestId('gas-total')).toHaveText('10,000円');
    // 3 人・10 円単位 → 3,330 円ずつ、運転した人 3,340 円
    await expect(page.getByTestId('people')).toHaveText('3 人');
    await expect(page.getByTestId('w-each')).toHaveText('3,330円');
    await expect(page.getByTestId('w-lines').locator('[data-line=driver] td')).toHaveText('3,340円');
    await page.getByTestId('w-unit').getByRole('radio', { name: '1 円' }).check();
    await expect(page.getByTestId('w-each')).toHaveText('3,333円');
    await expect(page.getByTestId('w-lines').locator('[data-line=driver] td')).toHaveText('3,334円');
    await page.getByTestId('w-unit').getByRole('radio', { name: '100 円' }).check();
    await expect(page.getByTestId('w-each')).toHaveText('3,300円');
    // 4 人にして、運転した人は払わない → 同乗者 3 人で割る
    await page.getByTestId('people-plus').click();
    await expect(page.getByTestId('people')).toHaveText('4 人');
    await page.getByTestId('w-driverfree').check();
    await expect(page.getByTestId('w-each')).toHaveText('3,300円');
    await expect(page.getByText('端数 100円 は集める人が持ちます')).toBeVisible();
    await expect(page.getByRole('link', { name: '旅行全体の立替を精算する（Tatekae）' })).toHaveAttribute('href', '/bosai_site/tatekae/');
    // 入力は端末に残る
    await page.reload();
    await expect(page.getByTestId('gas-total')).toHaveText('10,000円');
    await expect(page.getByTestId('people')).toHaveText('4 人');
  });

  test('1 km あたり・通勤・EV の電気代・3 種類の比較', async ({ page }) => {
    await page.goto('./');
    await fillNum(page, 'g-nenpi', 13);
    await fillNum(page, 'g-price', 170);
    await expect(page.getByTestId('perkm')).toHaveText('13.08円');
    await fillNum(page, 't-oneway', 10);
    await fillNum(page, 't-days', 20);
    // 400km ÷ 13 × 170 = 5,230.7 → 5,231 円
    await expect(page.getByTestId('t-lines').locator('[data-line=month] td')).toHaveText('5,231円');
    await page.getByTestId('gas-mode').getByRole('radio', { name: '電気自動車（EV）' }).check();
    await fillNum(page, 'g-km', 65);
    await fillNum(page, 'g-denpi', 6.5);
    await fillNum(page, 'g-elec', 31);
    // 往復 130km ÷ 6.5 × 31 = 620 円
    await expect(page.getByTestId('gas-total')).toHaveText('620円');
    await expect(page.getByRole('heading', { name: '電気代（EV）の計算' })).toBeVisible();
    const t = page.getByTestId('ev-table');
    await expect(t.locator('[data-row=ev] .badge')).toHaveText('いちばん安い');
  });
});

test.describe('給油記録 → 燃費グラフ', () => {
  test('満タン・継ぎ足し・満タンを記録すると満タン法で燃費が出て、グラフ・集計・元に戻す', async ({ page }) => {
    await page.goto('./');
    await tab(page, '給油記録');
    await expect(page.getByTestId('f-date')).toHaveValue('2026-12-01');
    await expect(page.getByTestId('avg-nenpi')).toHaveText('—');
    const rec = async (date: string, odo: number, liters: number, amount: number, full = true) => {
      await page.getByTestId('f-date').fill(date);
      await fillNum(page, 'f-odo', odo);
      await fillNum(page, 'f-liters', liters);
      await fillNum(page, 'f-amount', amount);
      if (!full) await page.getByTestId('f-full').uncheck();
      await page.getByTestId('f-save').click();
    };
    // 入力が足りないとエラー
    await page.getByTestId('f-save').click();
    await expect(page.getByRole('alert')).toHaveText('走行距離（オドメーターの値）を入れてください');
    await rec('2026-11-01', 10000, 30, 4950);
    await expect(page.getByText('記録しました（30 L・4,950円）')).toBeVisible();
    await expect(page.getByTestId('f-odo')).toHaveValue('');
    await expect(page.getByTestId('f-full')).toBeChecked();
    await rec('2026-11-10', 10200, 10, 1650, false);
    // 単価で入れる（金額は 20 × 165 = 3,300 円）
    await page.getByTestId('f-date').fill('2026-11-20');
    await fillNum(page, 'f-odo', 10600);
    await fillNum(page, 'f-liters', 20);
    await fillNum(page, 'f-unit', 165);
    await expect(page.getByText('金額 3,300円')).toBeVisible();
    await page.getByTestId('f-save').click();
    // 600km ÷ (10 + 20)L = 20.0 km/L
    await expect(page.getByTestId('avg-nenpi')).toHaveText('20.0 km/L');
    await expect(page.getByTestId('sum-amount')).toHaveText('9,900円');
    await expect(page.getByTestId('nenpi-chart').locator('svg')).toHaveAttribute('aria-label', /最新 20 km\/L/);
    await expect(page.getByTestId('fill-list').locator('li')).toHaveCount(3);
    await expect(page.getByTestId('fill-list').locator('li').first()).toContainText('20.0 km/L');
    await expect(page.getByTestId('fill-list').locator('li').nth(1)).toContainText('継ぎ足し');
    await page.getByTestId('chart-mode').getByRole('radio', { name: '月ごとの金額' }).check();
    await expect(page.getByTestId('month-chart')).toBeVisible();
    await expect(page.getByTestId('period-table').locator('tbody tr')).toHaveCount(1);
    await expect(page.getByTestId('period-table').locator('tbody tr').first()).toContainText('2026年11月');
    // 削除して元に戻す
    await page.getByRole('button', { name: '2026-11-20 の記録を削除' }).click();
    await expect(page.getByTestId('fill-list').locator('li')).toHaveCount(2);
    await page.getByRole('button', { name: '元に戻す' }).first().click();
    await expect(page.getByTestId('fill-list').locator('li')).toHaveCount(3);
    // 直す
    await page.getByRole('button', { name: '2026-11-20 の記録を直す' }).click();
    await expect(page.getByTestId('f-odo')).toHaveValue('10,600');
    await fillNum(page, 'f-odo', 10900);
    await page.getByTestId('f-save').click();
    await expect(page.getByTestId('avg-nenpi')).toHaveText('30.0 km/L');
    // 保存されている
    const d = await stored(page);
    expect(d.cars[0].fills).toHaveLength(3);
    // その場で燃費
    await fillNum(page, 'q-km', 450);
    await fillNum(page, 'q-liters', 30);
    await expect(page.getByTestId('q-nenpi')).toHaveText('15.00 km/L');
  });

  test('保存済みの記録: 平均燃費・月別と年別・ガソリン代の欄で平均燃費を使う', async ({ page }) => {
    await seed(page, SAMPLE);
    await page.goto('./');
    await tab(page, '給油記録');
    // 4,040km ÷ 246.5L = 16.39 → 16.4
    await expect(page.getByTestId('avg-nenpi')).toHaveText('16.4 km/L');
    await expect(page.getByTestId('latest-nenpi')).toHaveText('15.9 km/L');
    await expect(page.getByTestId('period-table').locator('tbody tr')).toHaveCount(6);
    await page.getByTestId('period').getByRole('radio', { name: '年別' }).check();
    await expect(page.getByTestId('period-table').locator('tbody tr')).toHaveCount(1);
    await expect(page.getByTestId('period-table').locator('tbody tr').first()).toContainText('46,975円');
    // 車を切り替えると記録も切り替わる
    await page.getByTestId('car-select').selectOption({ label: '軽バン' });
    await expect(page.getByText('まだ記録がありません。')).toBeVisible();
    await page.getByTestId('car-select').selectOption({ label: 'マイカー' });
    await tab(page, 'ガソリン代');
    await page.getByTestId('use-avg').click();
    await expect(page.getByTestId('g-nenpi')).toHaveValue('16.39');
  });

  test('CSV で保存して、別の車に読み込む', async ({ page }) => {
    await seed(page, SAMPLE);
    await page.goto('./');
    await tab(page, '給油記録');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('csv-export').click()]);
    expect(dl.suggestedFilename()).toBe('kuruma-kyuuyu-2026-12-01.csv');
    const path = await dl.path();
    await page.getByTestId('car-select').selectOption({ label: '軽バン' });
    const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.getByTestId('csv-import').click()]);
    await fc.setFiles(path!);
    await expect(page.getByText('9 件を読み込みました')).toBeVisible();
    await expect(page.getByTestId('avg-nenpi')).toHaveText('16.4 km/L');
    // 同じ CSV をもう一度読み込んでも重ならない
    const [fc2] = await Promise.all([page.waitForEvent('filechooser'), page.getByTestId('csv-import').click()]);
    await fc2.setFiles(path!);
    await expect(page.getByText('0 件を読み込みました（同じ記録 9 件は飛ばしました）')).toBeVisible();
  });
});

test.describe('税・維持費', () => {
  test('自動車税: 排気量と初回登録の境界・重課・月割、車検、年間の維持費', async ({ page }) => {
    await page.goto('./');
    await tab(page, '税・維持費');
    await fillNum(page, 'z-cc', 1500);
    await page.getByTestId('z-regy').selectOption('2019');
    await page.getByTestId('z-regm').selectOption('10');
    await expect(page.getByTestId('zei-amount')).toHaveText('30,500円');
    await page.getByTestId('z-regm').selectOption('9');
    await expect(page.getByTestId('zei-amount')).toHaveText('34,500円');
    await fillNum(page, 'z-cc', 1501);
    await expect(page.getByTestId('zei-amount')).toHaveText('39,500円');
    // 2013 年 3 月以前（13 年超）は重課、ハイブリッドは対象外
    await page.getByTestId('z-regy').selectOption('2013');
    await page.getByTestId('z-regm').selectOption('3');
    await expect(page.getByTestId('zei-amount')).toHaveText('45,400円');
    await expect(page.getByText('古い車は税が重くなります')).toBeVisible();
    await page.getByTestId('z-power').selectOption('hybrid');
    await expect(page.getByTestId('zei-amount')).toHaveText('39,500円');
    // 月割: 2024 年 4 月登録 1.8L の車を 6 月に買った
    await page.getByTestId('z-power').selectOption('gasoline');
    await page.getByTestId('z-regy').selectOption('2024');
    await page.getByTestId('z-buym').selectOption('6');
    await expect(page.getByTestId('tsukiwari')).toContainText('36,000円 × 9 か月 ÷ 12 = 27,000円');
    // 軽自動車
    await page.getByTestId('z-kind').selectOption('kei');
    await expect(page.getByTestId('zei-amount')).toHaveText('10,800円');
    await page.getByTestId('z-regy').selectOption('2015');
    await page.getByTestId('z-regm').selectOption('3');
    await expect(page.getByTestId('zei-amount')).toHaveText('7,200円');
    // 車検（軽）: 重量税 6,600 + 自賠責 17,540 + 手数料 1,800 + 整備 50,000
    await expect(page.getByTestId('shaken-total')).toHaveText('75,940円');
    await page.getByTestId('z-kind').selectOption('futsu');
    await page.getByTestId('z-regy').selectOption('2021');
    await fillNum(page, 'z-cc', 1500);
    await fillNum(page, 's-weight', 1.2);
    // 重量税 24,600 + 自賠責 17,650 + 1,800 + 50,000 = 94,050
    await expect(page.getByTestId('shaken-total')).toHaveText('94,050円');
    // 維持費: 30,500 + 47,025 + 70,000 + 燃料 88,000 + 駐車場 120,000 + 30,000 = 385,525
    await fillNum(page, 'i-parking', 10000);
    await expect(page.getByTestId('iji-year')).toHaveText('385,525円');
    await expect(page.getByTestId('iji-month')).toHaveText('32,127円');
    await expect(page.getByTestId('iji-perkm')).toHaveText('48.2円');
    await page.locator('#zei-table summary').click();
    await expect(page.locator('#zei-table table')).toContainText('110,000円');
  });

  test('「マイカー」の情報を使う', async ({ page }) => {
    await seed(page, SAMPLE);
    await page.goto('./');
    await tab(page, '税・維持費');
    await page.getByTestId('use-mycar').click();
    await expect(page.getByTestId('z-cc')).toHaveValue('1,496');
    await expect(page.getByTestId('zei-amount')).toHaveText('30,500円');
    await expect(page.getByTestId('i-nenpi')).toHaveValue('16.39');
  });
});

test.describe('比較・ローン', () => {
  test('カーローン 300 万円・3%・5 年 = 月々 53,906 円、ボーナス・残価で下がる。車種の比較', async ({ page }) => {
    await page.goto('./');
    await tab(page, '比較・ローン');
    await fillNum(page, 'l-price', 3000000);
    await fillNum(page, 'l-down', 0);
    await fillNum(page, 'l-rate', 3);
    await page.getByTestId('l-years').selectOption('5');
    await expect(page.getByTestId('loan-monthly')).toHaveText('53,906円');
    const total = Number((await page.getByTestId('loan-total').textContent())!.replace(/[^\d]/g, ''));
    expect(Math.abs(total - 53906 * 60)).toBeLessThan(100);
    await fillNum(page, 'l-bonus', 50000);
    await expect(page.getByText('ボーナス月は ＋50,000円（10 回）')).toBeVisible();
    const m2 = Number((await page.getByTestId('loan-monthly').textContent())!.replace(/[^\d]/g, ''));
    expect(m2).toBeLessThan(53906);
    await fillNum(page, 'l-bonus', 0);
    await fillNum(page, 'l-balloon', 3000000);
    await expect(page.getByText('借入額（価格 − 頭金）が 0 より大きく')).toBeVisible();
    await fillNum(page, 'l-balloon', 1000000);
    await expect(page.getByText('残価（据え置き）は、最終回にまとめて払うか')).toBeVisible();

    // 車種の比較（初期値: A ハイブリッド 300 万・B ガソリン 250 万、7 年・8,000 km）
    await expect(page.getByTestId('cmp-diff')).toBeVisible();
    await fillNum(page, 'c-km', 10000);
    await fillNum(page, 'c-gas', 160);
    await fillNum(page, 'b-price', 2600000);
    // 燃料代の差 106,667 − 64,000 = 42,667 → 40 万円 ÷ 42,667 = 9.4 年
    await expect(page.getByTestId('break-even')).toContainText('約 9.4 年');
    await expect(page.getByTestId('cum-chart')).toBeVisible();
  });
});

test.describe('点検・データ', () => {
  test('開いたときに近い予定と期限切れを表示（通知はしない）・オイル交換', async ({ page }) => {
    await seed(page, SAMPLE);
    await page.goto('./');
    const banner = page.getByTestId('remind-banner');
    await expect(banner).toBeVisible();
    await expect(banner.locator('[data-remind=tire] .rm-st')).toHaveText('期限切れ');
    await expect(banner.locator('[data-remind=shaken]')).toContainText('あと 27 日');
    await expect(banner.locator('[data-remind=hoken]')).toHaveCount(0);
    await banner.getByRole('button', { name: '点検・メンテの予定を見る・直す' }).click();
    await expect(page.getByRole('tab', { name: /点検・データ/ })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByTestId('remind-list').locator('li')).toHaveCount(4);
    await page.getByTestId('m-tire').fill('2027-11-20');
    await expect(banner.locator('[data-remind=tire]')).toHaveCount(0);
    await page.getByTestId('oil-today').click();
    await expect(page.getByTestId('m-oilodo')).toHaveValue('22,240');
    await expect(page.getByTestId('remind-list').locator('[data-remind=oil]')).toContainText('あと 5,000 km');
  });

  test('バックアップを保存 → 全部削除 → バックアップから戻す', async ({ page }) => {
    await seed(page, SAMPLE);
    await page.goto('./');
    await tab(page, '点検・データ');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('backup-export').click()]);
    expect(dl.suggestedFilename()).toBe('kuruma-backup-2026-12-01.json');
    const path = await dl.path();
    page.once('dialog', (d) => d.accept());
    await page.getByTestId('clear-all').click();
    await expect(page.getByText('保存しているもの: 車 1 台・給油の記録 0 件')).toBeVisible();
    await page.reload();
    await tab(page, '点検・データ');
    await expect(page.getByText('保存しているもの: 車 1 台・給油の記録 0 件')).toBeVisible();
    const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.getByTestId('backup-import').click()]);
    await fc.setFiles(path!);
    await expect(page.getByText('バックアップから戻しました（車 2 台・記録 9 件）')).toBeVisible();
    await page.reload();
    await tab(page, '給油記録');
    await expect(page.getByTestId('avg-nenpi')).toHaveText('16.4 km/L');
  });

  test('車の追加・名前の変更・削除（元に戻す）', async ({ page }) => {
    await page.goto('./');
    await tab(page, '点検・データ');
    await page.getByTestId('car-add').click();
    await page.getByTestId('car-name').fill('家族の車');
    await tab(page, '給油記録');
    await expect(page.getByRole('heading', { name: '給油を記録（家族の車）' })).toBeVisible();
    await tab(page, '点検・データ');
    await page.getByTestId('car-remove').click();
    await expect(page.getByText('「家族の車」と記録を削除しました')).toBeVisible();
    expect((await stored(page)).cars).toHaveLength(1);
    await page.getByRole('button', { name: '元に戻す' }).click();
    expect((await stored(page)).cars).toHaveLength(2);
  });
});

test.describe('全体', () => {
  test('キーボード: 数字キーと矢印でタブを切り替え・ダークモード', async ({ page }) => {
    await page.goto('./');
    await page.keyboard.press('3');
    await expect(page.getByRole('tab', { name: /税・維持費/ })).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('tab', { name: /比較・ローン/ })).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('End');
    await expect(page.getByRole('tab', { name: /点検・データ/ })).toHaveAttribute('aria-selected', 'true');
    await page.getByTestId('theme').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });

  test('壊れた保存データでも開ける', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('kuruma:v1:data', '{"cars":[{"fills":"x"}],"theme":3'));
    await page.goto('./');
    await expect(page.getByTestId('panel-gas')).toBeVisible();
  });
});
