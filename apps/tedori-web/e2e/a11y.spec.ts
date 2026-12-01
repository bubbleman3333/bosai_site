import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { tab } from './helpers.ts';

async function check(page: Page, label: string) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(r.violations.map((v) => `${label}: ${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

for (const scheme of ['light', 'dark'] as const) {
  test(`axe（${scheme}）: 全タブ・ダイアログ・ランディング・規約`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await page.goto('./#v=calc&pf=mercari&price=500&cost=400&sid=mercari-nekopos');
    await expect(page.getByTestId('loss')).toBeVisible();
    await check(page, '計算（赤字）');
    await page.getByLabel('仕入れ値・材料費').fill('x');
    await check(page, '計算（入力エラー）');
    await page.getByLabel('仕入れ値・材料費').fill('100');
    await page.getByLabel('メモ（商品名など）').fill('テスト');
    await page.getByRole('button', { name: '履歴に保存' }).click();
    await tab(page, '逆算');
    await page.getByLabel('目標の利益（円）').fill('500');
    await check(page, '逆算');
    await tab(page, '送料');
    await check(page, '送料');
    await tab(page, '値下げ');
    await page.getByLabel('値下げを頼まれた価格（この価格なら？）').fill('400');
    await check(page, '値下げ');
    await tab(page, 'まとめて');
    await page.getByRole('button', { name: '＋ 行を追加' }).click();
    await check(page, 'まとめて');
    await tab(page, '履歴');
    await check(page, '履歴');
    await tab(page, '設定');
    await check(page, '設定');
    await page.locator('body').click({ position: { x: 5, y: 5 } });
    await page.keyboard.press('?');
    await check(page, 'キーボード操作');
    await page.goto('soryo-hikaku/');
    await check(page, 'ランディング');
    await page.goto('terms/');
    await check(page, '利用規約');
    await page.goto('privacy/');
    await check(page, 'プライバシー');
  });
}
