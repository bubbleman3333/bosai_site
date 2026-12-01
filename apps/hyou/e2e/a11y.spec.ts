import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { tab } from './helpers.ts';

async function check(page: Page, label: string) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(r.violations.map((v) => `${label}: ${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

for (const scheme of ['light', 'dark'] as const) {
  test(`axe（${scheme}）: 空の画面・各タブ・差分の色・ダイアログ・ランディング・規約`, async ({ page }) => {
    test.setTimeout(150_000);
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await page.goto('./');
    await check(page, '空の画面');
    await page.getByRole('button', { name: '例を入れる' }).click();
    await page.getByRole('button', { name: '氏名', exact: true }).click();
    await check(page, '列');
    for (const t of ['行', '整形', '分割・結合', '置換', '集計', '手順・レシピ', '書き出し']) {
      await tab(page, t);
      await check(page, t);
    }
    await page.goto('csv-sabun/');
    await page.getByRole('button', { name: '例を入れる' }).click();
    await page.getByRole('button', { name: '名簿_旧（例）', exact: true }).click();
    await tab(page, '複数の表');
    await check(page, '複数の表');
    await page.getByRole('button', { name: '差分を出す' }).click();
    await check(page, '差分の結果');
    await page.locator('body').click({ position: { x: 2, y: 2 } });
    await page.keyboard.press('?');
    await expect(page.getByRole('dialog')).toBeVisible();
    await check(page, 'キーボード操作');
    await page.keyboard.press('Escape');
    for (const p of ['juusho-bunkatsu/', 'vlookup/', 'terms/', 'privacy/']) {
      await page.goto(p);
      await check(page, p);
    }
  });
}
