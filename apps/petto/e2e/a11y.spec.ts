import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { NOW, SAMPLE, seed, tab } from './helpers.ts';

async function check(page: Page, label: string) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(r.violations.map((v) => `${label}: ${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

for (const scheme of ['light', 'dark'] as const) {
  test(`axe（${scheme}）: 全画面・窓・ランディング・規約`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await page.clock.install({ time: NOW });
    await page.goto('./');
    await check(page, '初回（ようこそ）');
    await page.getByTestId('welcome-add').click();
    await check(page, 'ペットの登録');
    await page.keyboard.press('Escape');
    await seed(page, SAMPLE);
    await page.goto('./');
    await page.getByTestId('checks').locator('[data-check="water"]').click();
    await check(page, 'ホーム（チェック・予定・体重・お知らせ）');
    await page.getByRole('button', { name: '項目を編集' }).click();
    await check(page, 'お世話の項目');
    await page.keyboard.press('Escape');
    await tab(page, '年齢');
    await check(page, '年齢');
    await tab(page, 'ごはん');
    await page.getByTestId('food-treat').fill('200');
    await check(page, 'ごはん（おやつ超過）');
    await tab(page, '記録');
    await check(page, '記録（体重・費用）');
    await tab(page, '予定');
    await check(page, '予定');
    await page.getByTestId('care-add').click();
    await check(page, '予定の追加');
    await page.keyboard.press('Escape');
    await tab(page, 'もっと');
    for (const s of ['sim', 'flyer', 'sheet', 'bousai', 'data']) {
      await page.locator(`[data-sub="${s}"]`).click();
      await check(page, `もっと（${s}）`);
    }
    for (const p of ['inu-nenrei/', 'neko-gohan-ryou/', 'vaccine/', 'terms/', 'privacy/']) {
      await page.goto(p);
      await check(page, p);
    }
  });
}
