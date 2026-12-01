import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { box, open, tab, typeLine } from './helpers.ts';

async function check(page: Page, label: string) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(r.violations.map((v) => `${label}: ${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

for (const scheme of ['light', 'dark'] as const) {
  test(`axe（${scheme}）: 選ぶ画面・打つ画面・結果・記録・設定・ランディング・規約`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await open(page);
    await check(page, '測定（選ぶ）');
    for (const t of ['練習', '文章', '英語', '自分の文章']) {
      await tab(page, t);
      await check(page, `${t}（選ぶ）`);
    }
    await page.getByRole('button', { name: '例を入れる' }).click();
    await check(page, '自分の文章（入力あり）');
    await tab(page, '文章');
    await page.getByRole('button', { name: /ことわざ/ }).click();
    await expect(box(page)).toBeVisible();
    await page.keyboard.press('q');
    await check(page, '打つ画面（ミス）');
    for (let i = 0; i < 10; i++) await typeLine(page);
    await expect(page.locator('.result')).toBeVisible();
    await check(page, '結果');
    await tab(page, '記録');
    await check(page, '記録');
    await page.getByRole('button', { name: /設定/ }).click();
    await check(page, '設定ダイアログ');
    await page.keyboard.press('Escape');
    await tab(page, '文章');
    await page.getByRole('button', { name: /数字・テンキー/ }).click();
    await check(page, 'テンキー');
    await page.goto('kodomo/');
    await check(page, 'ランディング');
    await page.goto('terms/');
    await check(page, '利用規約');
    await page.goto('privacy/');
    await check(page, 'プライバシー');
  });
}
