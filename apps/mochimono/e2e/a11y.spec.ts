import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { NOW, row, tab, tick } from './helpers.ts';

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
    await check(page, 'つくる');
    await page.locator('details.preview summary').click();
    await check(page, 'つくる（項目を見る）');
    await page.getByTestId('create').click();
    await tick(page, 'スマホ');
    await row(page, 'スマホ').getByRole('button', { name: /毎回忘れる物にする/ }).click();
    await check(page, 'チェック');
    await row(page, '家の鍵').getByRole('button', { name: '家の鍵を編集' }).click();
    await check(page, '項目の編集');
    await page.keyboard.press('Escape');
    await page.getByTestId('share').click();
    await expect(page.getByTestId('share-url')).not.toHaveValue('');
    await check(page, '共有');
    await page.keyboard.press('Escape');
    await page.getByTestId('save-tpl').click();
    await check(page, 'テンプレートに保存');
    await page.keyboard.press('Escape');
    await page.getByTestId('hide-done').check();
    await check(page, '未チェックだけ');
    await tab(page, 'つくる');
    await page.getByTestId('tpl-grid').locator('[data-tpl="hikkoshi"]').click();
    await page.getByTestId('create').click();
    await check(page, 'やること（期限）');
    await tab(page, 'マイリスト');
    await check(page, 'マイリスト');
    for (const p of ['bousai/', 'hikkoshi/', 'shussan-nyuin/', 'terms/', 'privacy/']) {
      await page.goto(p);
      await check(page, p);
    }
  });
}

test('共有を受け取った画面（axe）', async ({ page }) => {
  const code = 'j' + Buffer.from(JSON.stringify({ v: 1, t: 'テスト', k: 'pack', c: [['a', 'A']], i: [['あ', 0, 1, '', 0]] })).toString('base64url');
  await page.goto(`./#l=${code}`);
  await expect(page.getByTestId('incoming')).toBeVisible();
  await check(page, '受け取り');
});
