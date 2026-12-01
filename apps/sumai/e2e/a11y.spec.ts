import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { SAMPLE, fillYen, seed, tab } from './helpers.ts';

async function check(page: Page, label: string) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(r.violations.map((v) => `${label}: ${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

for (const scheme of ['light', 'dark'] as const) {
  test(`axe（${scheme}）: 全画面・ランディング・規約`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await page.goto('./');
    await check(page, '初回（家賃の目安）');
    await seed(page, SAMPLE);
    await page.goto('./');
    await fillYen(page, 'tedori', 210000);
    await check(page, '家賃の目安（結果）');
    await page.getByTestId('meyasu-mode').getByRole('radio', { name: '生活費から逆算' }).check();
    await check(page, '生活費から逆算');
    await tab(page, '初期費用');
    await page.getByTestId('share').click();
    await check(page, '初期費用（結果・ヒント・共有）');
    await tab(page, '物件の比較');
    await check(page, '比較表');
    await tab(page, '引っ越し');
    await check(page, '引っ越し');
    await tab(page, '更新・退去');
    await fillYen(page, 'c-rent', 90000);
    await fillYen(page, 't-shiki', 70000);
    await check(page, '更新・退去');
    await page.locator('#basis summary').click();
    await check(page, '前提と出典');
    for (const p of ['shoki-hiyou/', 'taikyo-hiyou/', 'hikkoshi-hiyou/', 'terms/', 'privacy/']) {
      await page.goto(p);
      await check(page, p);
    }
  });
}
