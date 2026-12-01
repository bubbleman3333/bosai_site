import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { NOW, SAMPLE, seed, tab } from './helpers.ts';

async function check(page: Page, label: string) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(r.violations.map((v) => `${label}: ${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

for (const scheme of ['light', 'dark'] as const) {
  test(`axe（${scheme}）: 全画面・学習の各モード・窓・ランディング・規約`, async ({ page }) => {
    test.setTimeout(150_000);
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await page.clock.setFixedTime(NOW);
    await page.goto('./');
    await check(page, '初回（ホーム）');
    await seed(page, SAMPLE);
    await page.goto('./');
    await check(page, 'ホーム');
    await tab(page, '学習');
    await check(page, '学習の準備');
    await page.getByTestId('start').click();
    await check(page, 'めくる（問い）');
    await page.keyboard.press('Space');
    await check(page, 'めくる（答え）');
    await page.keyboard.press('1');
    await page.getByRole('button', { name: 'やめる' }).click();
    await page.locator('[data-mode="type"]').click();
    await page.getByTestId('start').click();
    await page.getByTestId('type-in').fill('x');
    await page.keyboard.press('Enter');
    await check(page, '入力（判定）');
    await page.getByRole('button', { name: 'やめる' }).click();
    await page.locator('[data-mode="choice"]').click();
    await page.getByTestId('start').click();
    await page.getByTestId('choices').locator('button').first().click();
    await check(page, '4 択（結果）');
    await page.getByRole('button', { name: 'やめる' }).click();
    await page.locator('#study-deck').selectOption({ label: '理科の用語' });
    await page.locator('[data-mode="cloze"]').click();
    await page.getByTestId('opt-cram').check();
    await page.getByTestId('start').click();
    await check(page, '赤シート');
    await page.getByRole('button', { name: 'やめる' }).click();
    await tab(page, 'カード');
    await page.locator('#import summary').click();
    await page.getByTestId('import-text').fill('apple\tりんご\nnew\t新しい');
    await page.getByTestId('import-preview').click();
    await check(page, 'カード（取り込みの確認）');
    await page.getByRole('button', { name: /^編集: apple/ }).click();
    await check(page, 'カードの編集');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: '🖨 印刷' }).click();
    await check(page, '印刷');
    await tab(page, '記録');
    await check(page, '記録');
    await tab(page, '設定');
    await check(page, '設定');
    for (const p of ['aka-sheet/', 'todoufuken/', 'boukyaku-kyokusen/', 'terms/', 'privacy/']) {
      await page.goto(p);
      await check(page, p);
    }
  });
}
