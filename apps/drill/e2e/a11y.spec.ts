import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { open, topic } from './helpers.ts';

async function check(page: Page, label: string) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(r.violations.map((v) => `${label}: ${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

for (const scheme of ['light', 'dark'] as const) {
  test(`axe（${scheme}）: 設定とプレビュー・各単元・採点モード・結果・ダイアログ・記録・ランディング・規約`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await open(page);
    await check(page, 'トップ');
    for (const t of ['九九', 'わり算', '分数', '時計', 'お金', '文章題', '大小', '単位', 'マス目']) {
      await topic(page, t);
      await check(page, t);
    }
    await topic(page, 'たし算');
    await page.getByRole('radio', { name: 'ひっ算' }).check();
    await check(page, '筆算');
    await page.getByLabel('問題数').selectOption('5');
    await page.getByTestId('solve-start').click();
    await check(page, '採点モード');
    await page.locator('input.ans-in').first().fill('1');
    await page.getByRole('button', { name: '答え合わせ' }).first().click();
    await check(page, '採点の結果');
    await page.getByRole('button', { name: 'プリントにもどる' }).click();
    await check(page, '記録');
    await page.getByTestId('print').click();
    await check(page, '印刷ダイアログ');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: '🔗 共有' }).click();
    await check(page, '共有ダイアログ');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'キーボード操作' }).click();
    await check(page, 'キーボード操作');
    await page.keyboard.press('Escape');
    await page.goto('3nensei/');
    await expect(page.locator('#app')).toHaveAttribute('data-mounted', '');
    await check(page, 'ランディング（3年生）');
    await page.goto('terms/');
    await check(page, '利用規約');
    await page.goto('privacy/');
    await check(page, 'プライバシー');
  });
}
