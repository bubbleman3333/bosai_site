import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { pick, setup, tab } from './helpers.ts';

async function check(page: Page, label: string) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(r.violations.map((v) => `${label}: ${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

for (const scheme of ['light', 'dark'] as const) {
  test(`axe（${scheme}）: 全タブ・図と一覧・印刷の種類・編集・設定・ランディング・規約`, async ({ page }) => {
    test.setTimeout(150_000);
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await setup(page);
    await check(page, '席の配置（図）');
    await page.getByRole('radio', { name: '卓ごとの一覧' }).check();
    await page.locator('[data-seat][data-guest]').first().click();
    await check(page, '席の配置（一覧・選択中）');
    await tab(page, '招待客リスト');
    await page.getByRole('button', { name: '川辺 誠さんを編集' }).click();
    await check(page, '招待客リスト（編集）');
    await tab(page, '印刷・デザイン');
    await check(page, '印刷（席次表）');
    for (const k of ['座席表', '席札', 'エスコートカード', '受付名簿']) {
      await pick(page, '印刷するもの', k);
      await check(page, `印刷（${k}）`);
    }
    await tab(page, 'イベント・保存');
    await check(page, 'イベント');
    await page.getByRole('button', { name: /設定/ }).click();
    await check(page, '設定ダイアログ');
    await page.keyboard.press('Escape');
    for (const p of ['kamiza/', 'katagaki/', 'sekifuda/', 'terms/', 'privacy/']) {
      await page.goto(p);
      await page.locator('#about, main').first().waitFor();
      await check(page, p);
    }
  });
}
