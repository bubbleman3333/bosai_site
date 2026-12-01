import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { addEvent, layout, open, tab } from './helpers.ts';

async function check(page: Page, label: string) {
  // プレビュー（.pv-inner）は印刷面の縮小表示で aria-hidden。前後の月の日付を意図的に薄く印刷する仕様のため対象から外す
  const r = await new AxeBuilder({ page }).exclude('.pv-inner').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(r.violations.map((v) => `${label}: ${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

for (const scheme of ['light', 'dark'] as const) {
  test(`axe（${scheme}）: 全タブ・予定の入力・各レイアウト・ランディング・規約`, async ({ page }) => {
    test.setTimeout(150_000);
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await open(page);
    await check(page, 'レイアウト');
    for (const l of ['月間', '週間', '卓上', '手帳リフィル']) {
      await layout(page, l);
      await check(page, l);
    }
    await tab(page, '表示');
    await check(page, '表示');
    await tab(page, '予定');
    await page.getByTestId('ev-kind').selectOption('nth');
    await check(page, '予定の入力');
    await page.getByTestId('tpl-gomi').click();
    await addEvent(page, { title: '誕生日', kind: 'yearly' });
    await page.locator('details.members summary').click();
    await check(page, '予定の一覧・家族の色');
    await tab(page, 'デザイン');
    await check(page, 'デザイン');
    await tab(page, '保存');
    await page.getByTestId('save-btn').click();
    await check(page, '保存');
    await page.locator('details.print-help summary').click();
    await check(page, '印刷のヘルプ');
    await page.goto('shukujitsu-2027/');
    await page.locator('details.faq-item summary').first().click();
    await check(page, 'ランディング');
    await page.goto('terms/');
    await check(page, '利用規約');
    await page.goto('privacy/');
    await check(page, 'プライバシー');
  });
}
