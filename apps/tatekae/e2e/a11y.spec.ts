import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { openTab } from './helpers.ts';

async function check(page: Page, label: string) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(r.violations.map((v) => `${label}: ${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

for (const scheme of ['light', 'dark'] as const) {
  test(`axe（${scheme}）: トップ・記録・精算・設定・入力・ダイアログ・規約`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await page.goto('./');
    await check(page, 'トップ（初回）');
    await page.getByRole('button', { name: 'サンプル（台湾旅行）で試してみる' }).click();
    await expect(page.locator('.transfer').first()).toBeVisible();
    await check(page, '精算');
    await openTab(page, '記録');
    await check(page, '記録');
    await openTab(page, '集計');
    await check(page, '集計');
    await openTab(page, '設定');
    await check(page, '設定');
    await openTab(page, '記録');
    await page.getByRole('button', { name: '立替を記録' }).click();
    await page.getByLabel('金額', { exact: true }).fill('1200+800');
    await page.getByRole('radio', { name: '比率指定' }).check();
    await check(page, '立替の入力');
    await page.getByRole('link', { name: /‹/ }).click();
    await page.getByRole('link', { name: '‹ グループ一覧' }).click();
    await check(page, 'トップ（グループあり）');
    await page.getByRole('button', { name: 'くわしく・事前登録' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await check(page, 'Pro ダイアログ');
    await page.goto('terms/');
    await check(page, '利用規約');
    await page.goto('privacy/');
    await check(page, 'プライバシー');
  });
}
