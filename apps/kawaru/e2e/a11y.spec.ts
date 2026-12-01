import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { input, openRecipes, pick } from './helpers.ts';

async function check(page: Page, label: string) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(r.violations.map((v) => `${label}: ${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

for (const scheme of ['light', 'dark'] as const) {
  test(`axe（${scheme}）: 各タブ・レシピ・置換のエラー・差分・文字化けの候補・ダイアログ・ランディング・規約`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await page.goto('./');
    await page.getByRole('button', { name: '例を入れる' }).click();
    await check(page, 'トップ');
    await page.getByLabel('組み合わせる（レシピ）').check();
    await pick(page, '整形', 'dedupe');
    await pick(page, '整形', 'sort');
    await openRecipes(page);
    await page.getByLabel('レシピの名前').fill('テスト');
    await page.getByRole('button', { name: 'レシピとして保存' }).click();
    await check(page, '整形・レシピ');
    await page.getByLabel('組み合わせる（レシピ）').uncheck();
    await pick(page, '置換', 'replace');
    await page.getByTestId('rule').first().getByRole('checkbox', { name: '正規表現' }).check();
    await page.getByLabel('ルール 1 の検索する文字').fill('(a+)+');
    await check(page, '置換（エラー）');
    await page.getByRole('button', { name: '差分' }).click();
    await check(page, '差分');
    await page.getByRole('button', { name: '結果', exact: true }).click();
    await pick(page, 'エンコード', 'bytes');
    await check(page, 'エンコード');
    await pick(page, '文字化け', 'mojibake');
    await page.getByRole('button', { name: '例を入れる' }).click();
    await expect(page.getByTestId('cand').first()).toBeVisible();
    await check(page, '文字化け');
    await page.getByText('設定', { exact: true }).click();
    await check(page, '設定');
    await page.locator('body').click({ position: { x: 2, y: 2 } });
    await page.keyboard.press('?');
    await expect(page.getByRole('dialog')).toBeVisible();
    await check(page, 'キーボード操作');
    await page.keyboard.press('Escape');
    await input(page).fill('');
    for (const p of ['romaji-henkan/', 'kyuujitai/', 'ikkatsu-chikan/', 'terms/', 'privacy/']) {
      await page.goto(p);
      await check(page, p);
    }
  });
}
