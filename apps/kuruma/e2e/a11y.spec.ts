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
    await check(page, '初回（ガソリン代）');
    await seed(page, SAMPLE);
    await page.goto('./');
    await fillNum(page, 'g-km', 120);
    await fillNum(page, 'g-toll', 3000);
    await check(page, 'ガソリン代・割り勘（結果・リマインド）');
    await tab(page, '給油記録');
    await page.getByTestId('f-save').click();
    await check(page, '給油記録（グラフ・集計・エラー）');
    await page.getByTestId('chart-mode').getByRole('radio', { name: '月ごとの金額' }).check();
    await check(page, '月ごとの金額');
    await tab(page, '税・維持費');
    await page.getByTestId('z-regy').selectOption('2010');
    await page.getByTestId('z-buym').selectOption('6');
    await page.locator('#zei-table summary').click();
    await check(page, '税・維持費（重課・月割・表）');
    await tab(page, '比較・ローン');
    await fillNum(page, 'l-balloon', 500000);
    await check(page, '比較・ローン');
    await tab(page, '点検・データ');
    await check(page, '点検・データ');
    await page.locator('#basis summary').click();
    await check(page, '前提と出典');
    for (const p of ['jidoushazei/', 'kyuuyu-kiroku/', 'car-loan/', 'terms/', 'privacy/']) {
      await page.goto(p);
      await check(page, p);
    }
  });
}
