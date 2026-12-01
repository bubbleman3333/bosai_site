import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { fillProfile, open, tab, watchExternal } from './helpers.ts';

test.describe('BMI・適正体重', () => {
  test('170 cm・65 kg・30 歳 → BMI 22.5・普通体重・標準体重・目標とする BMI・WHO', async ({ page }) => {
    await open(page);
    await fillProfile(page, 'bmi', { height: '170', weight: '65', age: '30' });
    const r = page.getByTestId('bmi-result');
    await expect(page.getByTestId('bmi-value')).toHaveText('22.5');
    await expect(r).toContainText('普通体重');
    await expect(page.getByTestId('bmi-who')).toContainText('普通');
    await expect(page.getByTestId('bmi-standard')).toHaveText('63.6 kg');
    await expect(page.getByTestId('bmi-target')).toContainText('18.5〜24.9');
    await expect(r).toContainText('目安であり、診断ではありません');
  });

  test('区分が変わる（低体重・肥満 1 度・WHO では過体重）', async ({ page }) => {
    await open(page);
    await fillProfile(page, 'bmi', { height: '160', weight: '45' });
    await expect(page.getByTestId('bmi-result')).toContainText('低体重');
    await page.getByTestId('bmi-weight').fill('70');
    await expect(page.getByTestId('bmi-value')).toHaveText('27.3');
    await expect(page.getByTestId('bmi-result')).toContainText('肥満（1度）');
    await expect(page.getByTestId('bmi-who')).toContainText('過体重');
  });

  test('± ボタン・全角数字・範囲外の案内・↑↓ キー', async ({ page }) => {
    await open(page);
    await page.getByTestId('bmi-height').fill('１７０');
    await page.getByTestId('bmi-weight').fill('65');
    await expect(page.getByTestId('bmi-value')).toHaveText('22.5');
    await page.getByRole('button', { name: '体重を 0.1 増やす' }).click();
    await expect(page.getByTestId('bmi-weight')).toHaveValue('65.1');
    await page.getByTestId('bmi-weight').press('ArrowDown');
    await page.getByTestId('bmi-weight').press('ArrowDown');
    await expect(page.getByTestId('bmi-weight')).toHaveValue('64.9');
    await page.getByTestId('bmi-height').fill('20');
    await expect(page.getByText('100〜250cm の範囲で入れてください')).toBeVisible();
    await expect(page.getByTestId('bmi-value')).toHaveCount(0);
  });

  test('結果の画像（PNG）を保存できる', async ({ page }) => {
    await open(page);
    await fillProfile(page, 'bmi', { height: '170', weight: '65' });
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: '画像を保存' }).click()]);
    expect(dl.suggestedFilename()).toBe('karada-bmi-2026-12-01.png');
    const buf = readFileSync((await dl.path())!);
    expect(buf.subarray(1, 4).toString()).toBe('PNG');
  });

  test('18 歳未満は子どもの体格へ案内する', async ({ page }) => {
    await open(page);
    await fillProfile(page, 'bmi', { age: '12' });
    await page.getByRole('button', { name: /子どもの体格/ }).click();
    await expect(page.getByRole('tab', { name: /^子どもの体格/ })).toHaveAttribute('aria-selected', 'true');
  });
});

test.describe('子どもの体格', () => {
  test('年齢でカウプ指数とローレル指数・学校保健の肥満度に切り替わる', async ({ page }) => {
    await open(page, 'kodomo-bmi/');
    await page.getByTestId('kodomo-years').fill('1');
    await page.getByTestId('kodomo-months').fill('6');
    await page.getByTestId('kodomo-height').fill('80');
    await page.getByTestId('kodomo-weight').fill('10');
    await expect(page.getByTestId('kodomo-mode')).toContainText('カウプ指数');
    await expect(page.getByTestId('kodomo-value')).toHaveText('15.6');
    await expect(page.getByTestId('kodomo-result')).toContainText('ふつう');
    // 10 歳男子 140 cm・40 kg: 標準体重 34.8 kg、肥満度 +14.9%
    await page.getByTestId('kodomo-years').fill('10');
    await page.getByTestId('kodomo-months').fill('0');
    await page.getByTestId('kodomo-height').fill('140');
    await page.getByTestId('kodomo-weight').fill('40');
    await expect(page.getByTestId('kodomo-mode')).toContainText('ローレル指数');
    await expect(page.getByTestId('kodomo-value')).toHaveText('146');
    await expect(page.getByTestId('kodomo-std')).toHaveText('34.8 kg');
    await expect(page.getByTestId('kodomo-degree')).toContainText('+14.9%');
    await expect(page.getByTestId('kodomo-degree')).toContainText('ふつう');
    // 性別で係数が変わる
    await page.getByRole('radio', { name: '女の子' }).check();
    await expect(page.getByTestId('kodomo-std')).toHaveText('34.1 kg');
    // 18 歳以上は成人の BMI へ
    await page.getByTestId('kodomo-years').fill('20');
    await expect(page.getByTestId('kodomo-result')).toContainText('成人の BMI');
  });
});

test.describe('基礎代謝・必要カロリー・目標体重', () => {
  test('4 つの式で基礎代謝を比べ、性別で値が変わる', async ({ page }) => {
    await open(page, 'kiso-taisha/');
    await fillProfile(page, 'energy', { sex: '男性', age: '30', height: '170', weight: '65' });
    await expect(page.getByTestId('bmr-value')).toContainText('1,497');
    const c = page.getByTestId('bmr-compare');
    for (const t of ['国立健康・栄養研究所の式', '1,497', '基礎代謝基準値 × 体重', '1,463', 'ハリス・ベネディクトの式', '1,607', 'ミフリン・セントジョーの式', '1,568']) await expect(c).toContainText(t);
    await page.getByRole('radio', { name: '女性', exact: true }).check();
    await expect(page.getByTestId('bmr-value')).not.toContainText('1,497');
  });

  test('身体活動レベル別の推定エネルギー必要量・付加量', async ({ page }) => {
    await open(page, 'hitsuyou-calorie/');
    await fillProfile(page, 'energy', { sex: '男性', age: '30', height: '170', weight: '65' });
    // 22.5 × 65 = 1,462.5 × 1.75 = 2,559
    await expect(page.getByTestId('eer-value')).toContainText('2,559');
    await page.getByRole('radio', { name: /低い（I）/ }).check();
    await expect(page.getByTestId('eer-value')).toContainText('2,194');
    await page.getByRole('radio', { name: '国立健康・栄養研究所の式' }).check();
    await expect(page.getByTestId('eer-value')).toContainText('2,246');
    await page.getByRole('radio', { name: '女性', exact: true }).check();
    await page.getByLabel('妊娠・授乳中の付加量').selectOption('mid');
    await expect(page.getByTestId('eer-result')).toContainText('付加量 250 kcal');
    await expect(page.getByTestId('eer-result')).toContainText('医師・助産師');
  });

  test('目標体重までの期間と、無理な計画の警告', async ({ page }) => {
    await open(page, 'genryou-kikan/');
    await fillProfile(page, 'energy', { sex: '女性', age: '30', height: '160', weight: '60' });
    await page.getByTestId('plan-target').fill('57');
    await expect(page.getByTestId('plan-days')).toContainText('90');
    await expect(page.getByRole('alert')).toHaveCount(0);
    await page.getByTestId('plan-target').fill('45');
    await page.getByTestId('plan-daily').fill('1200');
    await expect(page.getByRole('alert').filter({ hasText: '低体重' })).toBeVisible();
    await expect(page.getByRole('alert').filter({ hasText: '急すぎ' })).toBeVisible();
    await expect(page.getByRole('alert').filter({ hasText: '基礎代謝' })).toBeVisible();
    // 目標の日付から 1 日の差を逆算
    await page.getByTestId('plan-target').fill('57');
    await page.getByRole('radio', { name: '目標の日付' }).check();
    await page.locator('#plan-until').fill('2027-03-01');
    await expect(page.getByTestId('plan-per-day')).toHaveText('240 kcal');
  });
});

test.describe('運動・歩数', () => {
  test('運動を選んで消費カロリー・食べたものと比べる', async ({ page }) => {
    await open(page, 'shohi-calorie/');
    await fillProfile(page, 'ex', { weight: '60' });
    await page.getByRole('button', { name: '走る' }).click();
    await page.getByTestId('ex-activity').selectOption('jog');
    await page.getByRole('button', { name: '60 分' }).click();
    // 1.05 × 7.0 × 1 × 60 = 441
    await expect(page.getByTestId('ex-kcal')).toContainText('441');
    await page.getByLabel('食べたもの').selectOption('rice');
    await expect(page.getByTestId('food-compare')).toContainText('約 1.9 個（杯）分');
    await page.getByLabel('食べたもの').selectOption('custom');
    await page.getByTestId('food-kcal').fill('441');
    await expect(page.getByTestId('food-compare')).toContainText('約 60 分');
  });

  test('歩数 → 距離・時間・消費カロリー、距離 → 歩数', async ({ page }) => {
    await open(page, 'hosu-calorie/');
    await fillProfile(page, 'ex', { height: '170', weight: '60' });
    await page.getByRole('button', { name: '10,000 歩' }).click();
    await expect(page.getByTestId('steps-km')).toHaveText('約 7.65 km');
    await expect(page.getByTestId('steps-kcal')).toContainText('361');
    await page.getByTestId('stride').fill('70');
    await expect(page.getByTestId('steps-km')).toHaveText('約 7.00 km');
    await page.getByTestId('km').fill('1');
    await expect(page.getByTestId('km-steps')).toContainText('1,429 歩');
  });
});

test('体脂肪率（2 つの推定式）と腹囲の基準', async ({ page }) => {
  await open(page, 'taishibou/');
  await fillProfile(page, 'fat', { sex: '男性', age: '30', height: '178', weight: '72' });
  await expect(page.getByTestId('fat-deu')).toContainText('%');
  await page.getByTestId('fat-waist').fill('86');
  await page.getByTestId('fat-neck').fill('38');
  await expect(page.getByTestId('fat-navy')).toContainText('17.2%');
  await expect(page.getByTestId('fat-waist-check')).toContainText('基準以上');
  await page.getByRole('radio', { name: '女性', exact: true }).check();
  await expect(page.getByTestId('fat-hip')).toBeVisible();
  await expect(page.getByTestId('fat-waist-check')).toContainText('基準未満');
});

test.describe('妊娠週数・出産予定日', () => {
  test('最終月経開始日から: 今日の週数・予定日・ネーゲレ概算法・主な週数・産休', async ({ page }) => {
    await open(page, 'shussan-yoteibi/');
    await page.getByTestId('preg-date').fill('2026-09-01');
    await expect(page.getByTestId('preg-week')).toHaveText('妊娠 13 週 0 日');
    await expect(page.getByTestId('preg-result')).toContainText('妊娠 4 か月・妊娠初期');
    await expect(page.getByTestId('preg-due')).toHaveText('2027年6月8日（火）');
    await expect(page.getByTestId('preg-naegele')).toHaveText('2027年6月8日（火）');
    await expect(page.getByTestId('preg-milestones')).toContainText('正期産の始まり（37 週 0 日）');
    await expect(page.getByTestId('preg-leave')).toContainText('2027年4月28日');
    await page.getByLabel('多胎妊娠（双子など）').check();
    await expect(page.getByTestId('preg-leave')).toContainText('2027年3月3日');
    // 周期 35 日は 7 日遅く
    await page.getByTestId('preg-cycle').fill('35');
    await expect(page.getByTestId('preg-due')).toHaveText('2027年6月15日（火）');
    await page.getByLabel('日付', { exact: true }).fill('2027-03-01');
    await expect(page.getByTestId('preg-on-result')).toContainText('妊娠 24 週 6 日');
  });

  test('出産予定日から逆算する', async ({ page }) => {
    await open(page, 'ninshin-shusu/');
    await page.getByRole('radio', { name: '出産予定日から' }).check();
    await page.getByTestId('preg-date').fill('2027-06-08');
    await expect(page.getByTestId('preg-week')).toHaveText('妊娠 13 週 0 日');
    await expect(page.getByTestId('preg-lmp')).toHaveText('2026年9月1日（火）');
  });
});

test('水分の目安と、今日飲んだ量の記録（再読み込みしても残る）', async ({ page }) => {
  await open(page, 'suibun/');
  await fillProfile(page, 'water', { weight: '60' });
  await expect(page.getByTestId('water-drink')).toContainText('1.0');
  await page.getByTestId('water-sweat').fill('1');
  await expect(page.getByTestId('water-drink')).toContainText('1.5');
  await page.getByRole('button', { name: /^＋ コップ 1 杯/ }).click();
  await page.getByRole('button', { name: '＋ 500 mL' }).click();
  await expect(page.getByTestId('water-today')).toContainText('700 mL');
  await page.reload();
  await expect(page.getByTestId('water-today')).toContainText('700 mL');
});

test('睡眠: 起きる時刻から逆算・寝る時刻から・睡眠時間', async ({ page }) => {
  await open(page, 'suimin/');
  await page.getByTestId('sleep-time').fill('06:30');
  await expect(page.getByTestId('sleep-bedtimes')).toContainText('21:15');
  await expect(page.getByTestId('sleep-bedtimes')).toContainText('22:45');
  await expect(page.getByTestId('sleep-bedtimes')).toContainText('00:15');
  await page.getByLabel('寝つくまでの時間').selectOption('0');
  await expect(page.getByTestId('sleep-bedtimes')).toContainText('23:00');
  await page.getByRole('radio', { name: '寝る時刻から' }).check();
  await page.getByTestId('sleep-time').fill('23:00');
  await page.getByLabel('寝つくまでの時間').selectOption('15');
  await expect(page.getByTestId('sleep-waketimes')).toContainText('06:45');
  await page.getByRole('radio', { name: '睡眠時間' }).check();
  await page.getByLabel('寝た時刻', { exact: true }).fill('23:30');
  await page.getByLabel('起きた時刻', { exact: true }).fill('06:15');
  await expect(page.getByTestId('sleep-length')).toHaveText('6 時間 45 分');
});

test.describe('体重の記録', () => {
  test('記録・上書き・グラフ・一覧・削除・再読み込みで残る', async ({ page }) => {
    await open(page, 'taiju-kiroku/');
    for (const [d, w] of [['2026-11-28', '62.4'], ['2026-11-29', '62.0'], ['2026-11-30', '61.8'], ['2026-12-01', '61.5']]) {
      await page.getByLabel('日付', { exact: true }).fill(d);
      await page.getByTestId('log-weight').fill(w);
      await page.getByRole('button', { name: '記録する' }).click();
      await expect(page.getByTestId('log-msg')).toContainText('保存しました');
    }
    await expect(page.getByTestId('log-chart')).toBeVisible();
    await expect(page.getByTestId('log-latest')).toHaveText('61.5 kg');
    await expect(page.getByTestId('log-table').locator('tbody tr')).toHaveCount(4);
    // 同じ日付は上書き
    await page.getByTestId('log-weight').fill('61.2');
    await page.getByRole('button', { name: '記録する' }).click();
    await expect(page.getByTestId('log-msg')).toContainText('上書き');
    await expect(page.getByTestId('log-latest')).toHaveText('61.2 kg');
    await page.getByTestId('log-goal').fill('58');
    await expect(page.getByTestId('log-chart')).toContainText('目標 58.0');
    await page.getByRole('button', { name: '2026年11月28日（土）の記録を削除' }).click();
    await expect(page.getByTestId('log-table').locator('tbody tr')).toHaveCount(3);
    await page.reload();
    await expect(page.getByTestId('log-table').locator('tbody tr')).toHaveCount(3);
    await expect(page.getByTestId('log-chart')).toContainText('目標 58.0');
  });

  test('CSV の書き出しと読み込み・すべて消す', async ({ page }) => {
    await open(page, 'taiju-kiroku/');
    const csv = Buffer.from('\uFEFF日付,体重(kg),体脂肪率(%),腹囲(cm),メモ\n2026/11/1,64.0,30.1,82,朝\n2026/11/15,63.2,,,"外食, 多め"\n壊れた行\n');
    await page.getByTestId('log-file').setInputFiles({ name: 'weight.csv', mimeType: 'text/csv', buffer: csv });
    await expect(page.getByTestId('log-msg')).toContainText('2 件を読み込みました（読めなかった行 1 件）');
    await expect(page.getByTestId('log-table')).toContainText('外食, 多め');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'CSV で書き出す' }).click()]);
    expect(dl.suggestedFilename()).toBe('karada-weight-2026-12-01.csv');
    const text = readFileSync((await dl.path())!, 'utf8');
    expect(text.startsWith('\uFEFF日付,体重(kg)')).toBe(true);
    expect(text).toContain('2026-11-01,64,30.1,82,朝');
    expect(text).toContain('2026-11-15,63.2,,,"外食, 多め"');
    await page.getByRole('button', { name: '記録をすべて消す' }).click();
    await page.getByRole('button', { name: '本当に消す' }).click();
    await expect(page.getByText('まだ記録がありません')).toBeVisible();
  });
});

test.describe('共通', () => {
  test('基本情報はタブ間で共有し、端末に覚える（オフにすると残らない）', async ({ page }) => {
    await open(page);
    await fillProfile(page, 'bmi', { height: '165', weight: '55', age: '40' });
    await tab(page, '基礎代謝・必要カロリー');
    await expect(page.getByTestId('energy-height')).toHaveValue('165');
    await expect(page.getByTestId('energy-age')).toHaveValue('40');
    await page.reload();
    await expect(page.getByTestId('bmi-height')).toHaveValue('165');
    await page.getByRole('button', { name: /設定/ }).click();
    await page.getByLabel(/この端末に基本情報/).uncheck();
    await page.keyboard.press('Escape');
    await page.reload();
    await expect(page.getByTestId('bmi-height')).toHaveValue('');
  });

  test('ダークモード（設定で切り替え・再読み込みしても保つ）', async ({ page }) => {
    await open(page);
    await page.getByRole('button', { name: /設定/ }).click();
    await page.getByRole('radio', { name: 'ダーク' }).check();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });

  test('キーボード: 数字キーと矢印キーでタブを切り替える', async ({ page }) => {
    await open(page);
    await page.locator('body').click({ position: { x: 5, y: 5 } });
    await page.keyboard.press('6');
    await expect(page.getByRole('tab', { name: /^妊娠週数/ })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('tab', { name: /^妊娠週数/ })).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('tab', { name: /^水分/ })).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('End');
    await expect(page.getByRole('tab', { name: /^体重の記録/ })).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('Home');
    await expect(page.getByRole('tab', { name: /^BMI/ })).toHaveAttribute('aria-selected', 'true');
    // 入力欄の中では数字キーでタブが変わらない
    await page.getByTestId('bmi-height').fill('');
    await page.getByTestId('bmi-height').press('3');
    await expect(page.getByRole('tab', { name: /^BMI/ })).toHaveAttribute('aria-selected', 'true');
  });

  test('入力内容は外部に送信しない（全機能を使っても外部通信 0 件・URL にも入らない）', async ({ page }) => {
    const external: string[] = [];
    watchExternal(page, external);
    for (const p of ['./', 'bmi/', 'ninshin-shusu/', 'taiju-kiroku/', 'terms/', 'privacy/']) await page.goto(p);
    await open(page);
    await fillProfile(page, 'bmi', { height: '170', weight: '65', age: '30' });
    await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: '画像を保存' }).click()]);
    await tab(page, '子どもの体格');
    await page.getByTestId('kodomo-years').fill('8');
    await page.getByTestId('kodomo-height').fill('125');
    await page.getByTestId('kodomo-weight').fill('25');
    await tab(page, '基礎代謝・必要カロリー');
    await page.getByRole('radio', { name: '1 日の必要カロリー' }).check();
    await page.getByRole('radio', { name: '目標体重までの期間' }).check();
    await page.getByTestId('plan-target').fill('60');
    await tab(page, '運動・歩数');
    await page.getByRole('radio', { name: '歩数から計算' }).check();
    await tab(page, '体脂肪率・腹囲');
    await page.getByTestId('fat-waist').fill('80');
    await tab(page, '妊娠週数・予定日');
    await page.getByTestId('preg-date').fill('2026-09-01');
    await tab(page, '水分');
    await page.getByRole('button', { name: /^＋ コップ 1 杯/ }).click();
    await tab(page, '睡眠');
    await tab(page, '体重の記録');
    await page.getByTestId('log-weight').fill('65');
    await page.getByRole('button', { name: '記録する' }).click();
    await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'CSV で書き出す' }).click()]);
    await page.getByRole('button', { name: /設定/ }).click();
    await page.keyboard.press('Escape');
    expect(external).toEqual([]);
    expect(page.url()).toBe(new URL('./', page.url()).href);
    expect(page.url()).not.toMatch(/[?#]/);
    await expect(page.locator('.ad-slot')).toHaveCount(0);
  });

  test('ランディングを開くと、そのページのタブとモードが選ばれている', async ({ page }) => {
    const cases: [string, RegExp, string][] = [
      ['tekisei-taiju/', /^BMI/, '身長別の早見表'],
      ['kiso-taisha/', /^基礎代謝/, '基礎代謝'],
      ['hitsuyou-calorie/', /^基礎代謝/, '1 日の必要カロリー'],
      ['genryou-kikan/', /^基礎代謝/, '目標体重までの期間'],
      ['shohi-calorie/', /^運動/, '運動を選んで計算'],
      ['hosu-calorie/', /^運動/, '歩数から計算'],
    ];
    for (const [path, t, mode] of cases) {
      await open(page, path);
      await expect(page.getByRole('tab', { name: t })).toHaveAttribute('aria-selected', 'true');
      if (path === 'tekisei-taiju/') await expect(page.locator('details.table-card').first()).toHaveAttribute('open', '');
      else await expect(page.getByRole('radio', { name: mode, exact: true })).toBeChecked();
    }
  });
});
