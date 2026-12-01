import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { generate, open, pick, tab } from './helpers.ts';

async function check(page: Page, label: string) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(r.violations.map((v) => `${label}: ${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

for (const scheme of ['light', 'dark'] as const) {
  test(`axe（${scheme}）: 全タブ・ダイアログ・希望休の受付画面・ランディング・規約`, async ({ page, context }) => {
    test.setTimeout(150_000);
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await open(page, 'kaigo/');
    await check(page, 'シフト表（空）');
    await generate(page);
    await check(page, '自動作成（結果）');
    await tab(page, 'シフト表');
    await pick(page, 0, 3);
    await page.keyboard.press('k');
    await page.keyboard.press('Shift+ArrowRight');
    await check(page, 'シフト表（入力後・選択中）');
    await page.getByRole('radio', { name: '週間' }).click();
    await check(page, 'シフト表（週間）');
    for (const t of ['メンバー', '勤務パターン', '集計', '希望休', '印刷・出力']) {
      await tab(page, t);
      await check(page, t);
    }
    await tab(page, '希望休');
    await page.getByRole('button', { name: '受付 URL を作る' }).click();
    const url = await page.getByLabel('受付 URL', { exact: true }).inputValue();
    await page.getByRole('textbox', { name: '返ってきた希望' }).fill('山田 1,2');
    await page.getByRole('button', { name: '取り込む' }).click();
    await check(page, '希望休（取り込み後）');
    await page.getByRole('button', { name: '新しく作る', exact: true }).click();
    await check(page, '新規作成ダイアログ');
    await page.keyboard.press('Escape');
    const staff = await context.newPage();
    await staff.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await staff.goto(url);
    await staff.getByRole('combobox', { name: 'あなたの名前' }).selectOption('山田');
    await staff.getByRole('button', { name: /^1月\s*5\s*日/ }).click();
    await check(staff, '希望休の受付画面');
    await staff.close();
    await page.goto('insatsu/');
    await check(page, 'ランディング');
    await page.goto('terms/');
    await check(page, '利用規約');
    await page.goto('privacy/');
    await check(page, 'プライバシー');
  });
}
