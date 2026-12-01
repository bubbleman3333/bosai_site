import { expect, test } from '@playwright/test';
import { big, choose, field, fill, lineValue } from './helpers.ts';

// 年収 500 万円・社会保険料 75 万円（総務省の目安表と同じ 15%）を URL で渡して、単体テストと同じ数字になることを確かめる
const P500 = 't=zeikin&an=5000000&so=750000';

test.describe('年末の税金', () => {
  test('ふるさと納税: 上限の目安・家族で下がる・寄附額の自己負担・控除の受け方', async ({ page }) => {
    await page.goto(`./furusato-nozei/?${P500}&mode=furusato`);
    await expect(page.getByRole('tab', { name: /年末の税金/ })).toHaveAttribute('aria-selected', 'true');
    await expect(big(page)).toHaveText('約61,000円');
    expect(await lineValue(page, '上限 ＝')).toBe('61,029円');
    expect(await lineValue(page, '所得税率（判定）')).toBe('10%');
    await page.locator('label.toggle', { hasText: '配偶者控除の対象の配偶者がいる' }).click();
    await expect(big(page)).toHaveText('約52,000円');
    await fill(page, '19〜22 歳', '1');
    await expect(big(page)).toHaveText('約36,000円');
    await fill(page, '19〜22 歳', '0');
    await page.locator('label.toggle', { hasText: '配偶者控除の対象の配偶者がいる' }).click();
    await fill(page, '寄附する予定の合計（任意）', '61000');
    await expect(page.locator('.result')).toContainText('実質の自己負担');
    expect(await lineValue(page, '実質の自己負担')).toMatch(/^2,00\d円$/); // 1 円未満の切り捨てで数円ずれる
    await fill(page, '寄附する予定の合計（任意）', '100000');
    await expect(page.locator('.note-warn').filter({ hasText: '上限の目安' })).toBeVisible();
    await choose(page, '確定申告');
    await expect(page.locator('.result')).toContainText('所得税が減る額');
    await expect(page).toHaveURL(/fm=shinkoku/);
    await expect(page.locator('#tool .note-warn strong', { hasText: '12 月 31 日まで' })).toBeVisible();
  });

  test('年末調整: 戻る額・iDeCo で増える・源泉徴収が少なければ追加で納める', async ({ page }) => {
    await page.goto(`./nenmatsu-chousei/?${P500}&mode=nenmatsu&wh=120000`);
    await expect(big(page)).toHaveText('約29,700円 戻る');
    expect(await lineValue(page, '年税額（復興特別所得税込み）')).toBe('90,300円');
    await fill(page, 'iDeCo・小規模企業共済の掛金（1 年分）', '276000');
    await expect(big(page)).toHaveText('約43,800円 戻る');
    await fill(page, '源泉徴収された所得税（1〜12 月の合計）', '50000');
    await expect(big(page)).toHaveText('約26,200円 追加で納める');
    // 子育て特例: 一般の生命保険料 12 万円 → 4 万円 → 6 万円
    await fill(page, '一般の生命保険料（新契約・1 年分）', '120000');
    expect(await lineValue(page, '生命保険料控除')).toBe('−40,000円');
    await page.locator('label.toggle', { hasText: '23 歳未満の扶養親族がいる' }).click();
    expect(await lineValue(page, '生命保険料控除')).toBe('−60,000円');
  });

  test('医療費控除: 還付の目安・足切り・セルフメディケーション税制との比較', async ({ page }) => {
    await page.goto(`./iryouhi-koujo/?${P500}&mode=iryouhi`);
    await expect(big(page)).toHaveText('約2,500円');
    expect(await lineValue(page, '医療費控除額')).toBe('50,000円');
    await fill(page, '1 年間に払った医療費（家族の分も合計）', '80000');
    await expect(big(page)).toHaveText('0円');
    await expect(page.locator('.result-sub')).toContainText('あと 20,001円');
    await fill(page, '（比較）対象の市販薬の購入額', '60000');
    await expect(page.getByTestId('medical-best')).toContainText('セルフメディケーション税制');
    await expect(big(page)).toHaveText('約2,400円');
  });

  test('住宅ローン控除: 年末残高 × 0.7%・入居年で限度額が変わる・借入条件から 13 年分', async ({ page }) => {
    await page.goto(`./jutaku-loan-koujo/?${P500}&mode=jutaku`);
    expect(await lineValue(page, '控除額（残高と限度額の少ない方 × 0.7%）')).toBe('210,000円');
    await expect(big(page)).toHaveText('約178,800円');
    expect(await lineValue(page, '住民税から（翌年度）')).toBe('−88,500円');
    await field(page, '住宅の省エネ性能').selectOption('other');
    await expect(big(page)).toHaveText('対象外');
    await field(page, '入居した年').selectOption('2023');
    expect(await lineValue(page, '借入限度額')).toBe('30,000,000円');
    await field(page, '入居した年').selectOption('2026');
    await field(page, '住宅の省エネ性能').selectOption('shoene');
    expect(await lineValue(page, '借入限度額')).toBe('20,000,000円');
    await page.locator('label.toggle', { hasText: '子育て世帯・若者夫婦世帯' }).click();
    expect(await lineValue(page, '借入限度額')).toBe('30,000,000円');
    await choose(page, '借入条件から計算');
    await expect(page.getByTestId('housing-total')).toContainText('13 年間の合計');
    await page.getByText('年ごとの表を見る').click();
    await expect(page.getByTestId('housing-table').locator('tbody tr')).toHaveCount(13);
  });

  test('手取り → 年末の税金へ条件を引き継ぐ・モード間のリンク・Alt+0', async ({ page }) => {
    await page.goto('./tedori/');
    await fill(page, '年収（額面・税込み）', '6000000');
    await page.getByRole('navigation', { name: 'この年収で年末の税金を計算' }).getByRole('link', { name: 'ふるさと納税の上限' }).click();
    await expect(page).toHaveURL(/furusato-nozei\/\?t=zeikin&an=6000000/);
    await expect(page.getByRole('tab', { name: /年末の税金/ })).toHaveAttribute('aria-selected', 'true');
    await expect(field(page, '今年の年収（給与の額面・賞与込み）')).toHaveValue('6,000,000');
    await page.getByRole('navigation', { name: '同じ年収でほかの計算' }).getByRole('link', { name: '年末調整の還付' }).click();
    await expect(page).toHaveURL(/nenmatsu-chousei\/.*an=6000000/);
    await expect(page.getByRole('radio', { name: '年末調整' })).toBeChecked();
    await page.goto('./');
    await expect(page.locator('#app')).toHaveAttribute('data-mounted', '');
    await expect(page.getByRole('tab', { name: /消費税/ })).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('Alt+0');
    await expect(page.getByRole('tab', { name: /年末の税金/ })).toHaveAttribute('aria-selected', 'true');
  });

  test('前提の表（出典・要確認）と、入力を外部に送らない', async ({ page }) => {
    const external: string[] = [];
    page.on('request', (r) => {
      if (!r.url().startsWith('http://localhost') || r.method() !== 'GET') external.push(`${r.method()} ${r.url()}`);
    });
    for (const path of ['furusato-nozei/', 'nenmatsu-chousei/', 'iryouhi-koujo/', 'jutaku-loan-koujo/']) {
      await page.goto(`./${path}`);
      await expect(big(page)).not.toHaveText('');
    }
    await fill(page, '今年の年収（給与の額面・賞与込み）', '7777777');
    await page.locator('#tool summary', { hasText: '計算の前提（2026 年分' }).click();
    await expect(page.locator('#tool .badge-check').first()).toHaveText('要確認');
    await expect(page.locator('#tool')).toContainText('総務省');
    await page.waitForTimeout(300);
    expect(external).toEqual([]);
  });
});
