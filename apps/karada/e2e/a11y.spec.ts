import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { fillProfile, open, tab } from './helpers.ts';

async function check(page: Page, label: string) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(r.violations.map((v) => `${label}: ${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

for (const scheme of ['light', 'dark'] as const) {
  test(`axe（${scheme}）: 全タブ（入力前・入力後）・警告・記録・設定・ランディング・規約`, async ({ page }) => {
    test.setTimeout(150_000);
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await open(page);
    await check(page, 'BMI（入力前）');
    await fillProfile(page, 'bmi', { height: '160', weight: '72', age: '30' });
    await page.locator('details.table-card').first().locator('summary').click();
    await page.locator('details.table-card').nth(1).locator('summary').click();
    await page.locator('details.sources-box summary').click();
    await check(page, 'BMI（結果・表・出典）');
    await page.getByTestId('bmi-height').fill('10');
    await check(page, 'BMI（範囲外）');
    await tab(page, '子どもの体格');
    await page.getByTestId('kodomo-years').fill('9');
    await page.getByTestId('kodomo-height').fill('130');
    await page.getByTestId('kodomo-weight').fill('35');
    await check(page, '子ども');
    await tab(page, '基礎代謝・必要カロリー');
    await fillProfile(page, 'energy', { height: '160', weight: '50', age: '30' });
    await check(page, '基礎代謝');
    await page.getByRole('radio', { name: '1 日の必要カロリー' }).check();
    await page.getByLabel('妊娠・授乳中の付加量').selectOption('late');
    await check(page, '必要カロリー');
    await page.getByRole('radio', { name: '目標体重までの期間' }).check();
    await page.getByTestId('plan-target').fill('42');
    await page.getByTestId('plan-daily').fill('900');
    await check(page, '目標体重（警告）');
    await tab(page, '運動・歩数');
    await check(page, '運動');
    await page.locator('details.table-card summary').click();
    await check(page, 'メッツ表');
    await page.getByRole('radio', { name: '歩数から計算' }).check();
    await check(page, '歩数');
    await tab(page, '体脂肪率・腹囲');
    await page.getByTestId('fat-waist').fill('95');
    await page.getByTestId('fat-neck').fill('33');
    await page.getByTestId('fat-hip').fill('100');
    await check(page, '体脂肪');
    await tab(page, '妊娠週数・予定日');
    await page.getByTestId('preg-date').fill('2026-09-01');
    await check(page, '妊娠');
    await tab(page, '水分');
    await page.getByRole('button', { name: /^＋ コップ 1 杯/ }).click();
    await check(page, '水分');
    await tab(page, '睡眠');
    await check(page, '睡眠');
    await tab(page, '体重の記録');
    await check(page, '記録（空）');
    await page.getByTestId('log-weight').fill('50');
    await page.getByRole('button', { name: '記録する' }).click();
    await page.getByLabel('日付', { exact: true }).fill('2026-11-20');
    await page.getByTestId('log-weight').fill('51');
    await page.getByRole('button', { name: '記録する' }).click();
    await page.getByTestId('log-goal').fill('49');
    await check(page, '記録（グラフ）');
    await page.getByRole('button', { name: /設定/ }).click();
    await check(page, '設定ダイアログ');
    await page.keyboard.press('Escape');
    await page.goto('ninshin-shusu/');
    await check(page, 'ランディング');
    await page.goto('terms/');
    await check(page, '利用規約');
    await page.goto('privacy/');
    await check(page, 'プライバシー');
  });
}
