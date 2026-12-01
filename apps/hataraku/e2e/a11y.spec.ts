import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { SAMPLE, fillNum, fixToday, seed, tab } from './helpers.ts';

async function check(page: Page, label: string) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(r.violations.map((v) => `${label}: ${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

for (const scheme of ['light', 'dark'] as const) {
  test(`axe（${scheme}）: 全画面・ランディング・規約`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await fixToday(page);
    await page.goto('./');
    await check(page, '初回（勤務時間）');
    await seed(page, SAMPLE);
    await page.goto('./');
    await page.getByTestId('d-brk').fill('20');
    await page.locator('#tc-import summary').click();
    await page.getByTestId('tc-paste').fill('40 9:00 18:00');
    await page.getByTestId('tc-import').click();
    await check(page, '勤務時間（記録・休憩の注意・取り込みエラー）');
    await tab(page, '残業代');
    await page.locator('#rates summary').click();
    await check(page, '残業代（タイムカード）');
    await page.getByTestId('z-src').getByText('時間を直接入れる').click();
    await fillNum(page, 'z-ot', 75);
    await check(page, '残業代（直接入力）');
    await tab(page, '有給');
    await check(page, '有給休暇（残り・5 日・記録・表）');
    await tab(page, '換算');
    await fillNum(page, 's-min', 1300);
    await page.getByTestId('j-ot-3').fill('90');
    await page.getByTestId('j-ot-3').blur();
    await check(page, '換算・上限（最低賃金を下回る・上限超え）');
    await tab(page, '明細');
    await check(page, '明細・印刷');
    await page.locator('#basis summary').click();
    await check(page, '前提と出典');
    for (const p of ['timecard/', 'yuukyuu-part/', '36kyoutei/', 'terms/', 'privacy/']) {
      await page.goto(p);
      await check(page, p);
    }
  });
}
