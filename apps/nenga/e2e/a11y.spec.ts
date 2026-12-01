import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { open, pick, tab } from './helpers.ts';

async function check(page: Page, label: string) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(r.violations.map((v) => `${label}: ${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

for (const scheme of ['light', 'dark'] as const) {
  test(`axe（${scheme}）: 全タブ・編集とチェック・宛名・便利情報・保存・設定・ランディング・規約`, async ({ page }) => {
    test.setTimeout(150_000);
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await open(page);
    await check(page, '文例メーカー');
    await page.getByRole('button', { name: '案 1を書きかえる' }).click();
    await page.getByTestId('editor').fill('新年あけましておめでとうございます\n去年は、ありがとう。');
    await page.getByRole('button', { name: '案 2をお気に入りに入れる' }).click();
    await page.locator('details.guide summary').first().click();
    await check(page, '編集とチェック・賀詞の表');
    await tab(page, '一言・添え書き');
    await check(page, '一言');
    await tab(page, 'じまい・喪中・寒中');
    await pick(page, '種類', '喪中はがき');
    await page.getByTestId('mochu-age').fill('90');
    await check(page, '喪中');
    await tab(page, '宛名');
    await page.getByTestId('atena-zip').fill('123');
    await page.getByTestId('atena-addr1').fill('東京都千代田区1-2-3');
    await page.getByTestId('atena-sei').fill('山田');
    await page.getByTestId('atena-mei-0').fill('太郎');
    await page.locator('details.guide summary').click();
    await check(page, '宛名');
    await tab(page, '年末年始の便利情報');
    await check(page, '投函の目安');
    for (const m of ['干支', 'お年玉', '正月の日付']) {
      await pick(page, '知りたいこと', m);
      await check(page, m);
    }
    await tab(page, 'お気に入り・保存');
    await check(page, '保存');
    await page.getByRole('button', { name: /設定/ }).click();
    await check(page, '設定ダイアログ');
    await page.keyboard.press('Escape');
    await page.goto('mochu/');
    await check(page, 'ランディング');
    await page.goto('terms/');
    await check(page, '利用規約');
    await page.goto('privacy/');
    await check(page, 'プライバシー');
  });
}
