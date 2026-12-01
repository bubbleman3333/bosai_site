import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { NOW, SAMPLE as sample, seed, tab } from './helpers.ts';

async function check(page: Page, label: string) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(r.violations.map((v) => `${label}: ${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

for (const scheme of ['light', 'dark'] as const) {
  test(`axe（${scheme}）: 全画面・ダイアログ・ランディング・規約`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await page.clock.install({ time: NOW });
    await page.goto('./');
    await check(page, '初回（記帳）');
    await seed(page, sample);
    await page.goto('./');
    await page.locator('summary', { hasText: 'メモ・支払方法' }).click();
    await check(page, '記帳（案内・まとめ・電卓・バッジ）');
    await page.locator('.keypad [data-key="5"]').click();
    await page.getByTestId('cats').locator('[data-cat="food"]').click();
    await check(page, '記帳（お知らせ）');
    await page.getByTestId('recent').getByRole('button').first().click();
    await check(page, '記録を直す');
    await page.keyboard.press('Escape');
    await tab(page, 'カレンダー');
    await page.locator('[data-day="2026-12-03"]').click();
    await check(page, 'カレンダー');
    await tab(page, 'グラフ');
    await check(page, 'グラフ（月）');
    await page.getByTestId('mode-year').click();
    await check(page, 'グラフ（年）');
    await tab(page, '予算');
    await page.getByTestId('sk-take').fill('250000');
    await check(page, '予算（使いすぎ・ふりかえり・先取り）');
    await tab(page, '設定');
    await page.getByTestId('csv-file').setInputFiles({ name: 'm.csv', mimeType: 'text/csv', buffer: Buffer.from('ご利用日,ご利用店名,ご利用金額\n2026/12/03,スーパー,32000\n2026/12/04,NETFLIX,1590\n') });
    await check(page, '設定（CSV の確認）');
    await page.getByTestId('add-recurring').click();
    await check(page, '定期の登録');
    await page.keyboard.press('Escape');
    await page.getByTestId('add-card').click();
    await check(page, 'カードの登録');
    await page.keyboard.press('Escape');
    for (const p of ['yosan/', 'sakidori-chokin/', 'csv-torikomi/', 'terms/', 'privacy/']) {
      await page.goto(p);
      await check(page, p);
    }
  });
}

test('パスコードの画面（axe）', async ({ page }) => {
  await seed(page, { ...sample, settings: { theme: 'auto', lock: { salt: 'abc', hash: 'a'.repeat(64) } } });
  await page.goto('./');
  await expect(page.getByRole('heading', { name: /パスコード/ })).toBeVisible();
  await check(page, 'ロック');
});
