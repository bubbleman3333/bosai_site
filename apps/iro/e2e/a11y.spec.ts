import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { makePng, open, tab } from './helpers.ts';

// 利用者が選んだ色をそのまま見せるプレビュー（文字色と背景色の見本・配色の使用例・色覚の文字見本）は、
// 色そのものを確かめるための表示なので、コントラストの検査から外す
async function check(page: Page, label: string) {
  const r = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .exclude('.ct-sample')
    .exclude('.sg-chip')
    .exclude('.cvd-text')
    .exclude('.mock')
    .analyze();
  expect(r.violations.map((v) => `${label}: ${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

for (const scheme of ['light', 'dark'] as const) {
  test(`axe（${scheme}）: 全タブ・ダイアログ・ランディング・和色ページ・規約`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await open(page);
    await page.getByRole('button', { name: '☆ お気に入り' }).click();
    await check(page, '変換');
    for (const t of ['配色', 'グラデーション', 'コントラスト', '色覚', '色見本', '出力']) {
      await tab(page, t);
      await check(page, t);
    }
    await tab(page, '画像から');
    const png = await makePng(page, [['#165e83', 0.6], ['#f8b500', 0.4]]);
    await page.locator('input[type=file]').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: png });
    await expect(page.locator('.ext-list li')).toHaveCount(2);
    await check(page, '画像から');
    await page.getByRole('button', { name: '共有 URL' }).click();
    await check(page, '共有ダイアログ');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'キー操作 ?' }).click();
    await check(page, 'キー操作');
    await page.keyboard.press('Escape');
    for (const p of ['contrast/', 'wairo/', 'wairo/aiiro/', 'web-iro/', 'terms/', 'privacy/']) {
      await page.goto(p);
      await check(page, p);
    }
  });
}
