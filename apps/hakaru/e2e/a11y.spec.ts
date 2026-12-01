import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { tab } from './helpers.ts';

async function check(page: Page, label: string) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(r.violations.map((v) => `${label}: ${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

for (const scheme of ['light', 'dark'] as const) {
  test(`axe（${scheme}）: 全タブ・エラー・ダイアログ・ランディング・規約`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await page.goto('./#v=convert&c=length&f=in&t=cm&x=12');
    await check(page, '単位換算');
    await page.getByTestId('conv-a').fill('1+');
    await check(page, '単位換算（入力エラー）');
    await page.getByTestId('conv-b').fill('100');
    await page.getByRole('button', { name: 'お気に入り' }).click();
    await page.getByRole('button', { name: '電卓' }).click();
    await page.getByLabel('単位を探す').fill('坪');
    await check(page, '単位換算（お気に入り・電卓・検索）');
    await tab(page, '料理');
    await check(page, '料理');
    await tab(page, 'サイズ');
    await page.locator('#size-val').fill('40');
    await check(page, 'サイズ（範囲外）');
    await page.getByRole('radio', { name: '指輪' }).check();
    await check(page, 'サイズ（指輪）');
    await tab(page, '不動産');
    await check(page, '不動産');
    await tab(page, '換算表');
    await check(page, '換算表');
    await page.getByLabel('刻み').fill('0');
    await check(page, '換算表（エラー）');
    await page.waitForTimeout(1300);
    await tab(page, '履歴');
    await check(page, '履歴');
    await tab(page, '設定');
    await check(page, '設定');
    await page.locator('body').click({ position: { x: 5, y: 5 } });
    await page.keyboard.press('?');
    await check(page, 'キーボード操作');
    await page.keyboard.press('Escape');
    for (const p of ['tsubo-heibei/', 'jo-heibei/', 'ring-size/', 'terms/', 'privacy/']) {
      await page.goto(p);
      await check(page, p);
    }
  });
}
