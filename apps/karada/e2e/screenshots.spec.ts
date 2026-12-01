import { test } from '@playwright/test';
import { fillProfile, open, tab } from './helpers.ts';

// README 用のスクリーンショット（docs/）。mobile（390×844）で撮る
test('スクリーンショット', async ({ page }) => {
  test.setTimeout(90_000);
  const shot = (name: string, full = false) => page.screenshot({ path: `docs/screenshot-${name}.png`, fullPage: full });
  await open(page);
  await shot('top');
  await fillProfile(page, 'bmi', { height: '170', weight: '65', age: '30' });
  await page.getByTestId('bmi-result').scrollIntoViewIfNeeded();
  await shot('bmi');
  await tab(page, '基礎代謝・必要カロリー');
  await fillProfile(page, 'energy', { sex: '男性' });
  await page.getByTestId('bmr-result').scrollIntoViewIfNeeded();
  await shot('bmr');
  await page.getByRole('radio', { name: '目標体重までの期間' }).check();
  await page.getByTestId('plan-target').fill('58');
  await page.getByTestId('plan-daily').fill('900');
  await page.getByTestId('plan-result').scrollIntoViewIfNeeded();
  await shot('plan-warning');
  await tab(page, '運動・歩数');
  await page.getByRole('radio', { name: '歩数から計算' }).check();
  await page.getByRole('button', { name: '10,000 歩' }).click();
  await page.getByTestId('steps-result').scrollIntoViewIfNeeded();
  await shot('steps');
  await tab(page, '妊娠週数・予定日');
  await page.getByTestId('preg-date').fill('2026-09-01');
  await page.getByTestId('preg-result').scrollIntoViewIfNeeded();
  await shot('pregnancy');
  await tab(page, '睡眠');
  await page.getByTestId('sleep-result').scrollIntoViewIfNeeded();
  await shot('sleep');
  await tab(page, '体重の記録');
  const ws = [66.2, 66.0, 65.8, 66.1, 65.6, 65.4, 65.5, 65.1, 64.9, 65.0, 64.6, 64.4, 64.5, 64.1];
  for (let i = 0; i < ws.length; i++) {
    await page.getByLabel('日付', { exact: true }).fill(new Date(Date.UTC(2026, 10, 18 + i)).toISOString().slice(0, 10));
    await page.getByTestId('log-weight').fill(String(ws[i]));
    await page.getByRole('button', { name: '記録する' }).click();
  }
  await page.getByTestId('log-goal').fill('63');
  await page.getByTestId('log-chart').evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await shot('log');
  await page.setViewportSize({ width: 1280, height: 900 });
  await tab(page, 'BMI・適正体重');
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot('desktop');
  await page.emulateMedia({ colorScheme: 'dark' });
  await shot('desktop-dark');
});
