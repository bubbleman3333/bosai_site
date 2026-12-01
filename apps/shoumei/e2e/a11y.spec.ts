import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { loadFigure, openTab } from './helpers.ts';

async function check(page: Page, label: string) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(r.violations.map((v) => `${label}: ${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

for (const scheme of ['light', 'dark'] as const) {
  test(`axe（${scheme}）: 読み込み前・各タブ・ダイアログ・ランディング・規約`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await page.goto('./');
    await check(page, 'トップ（写真なし）');
    await loadFigure(page);
    for (const t of ['位置', '明るさ・色', '背景', 'サイズ', '印刷・保存']) {
      await openTab(page, t);
      if (t === '背景') await page.getByRole('button', { name: '背景を自動で選ぶ' }).click();
      if (t === '印刷・保存') {
        await page.getByText('違うサイズを同じ用紙に並べる').click();
        await page.getByRole('button', { name: '＋ サイズを追加' }).click();
      }
      await check(page, t);
    }
    await page.getByRole('button', { name: 'キーボード操作' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await check(page, 'キーボード操作');
    await page.keyboard.press('Escape');
    for (const path of ['passport/', 'size-ichiran/', 'l-ban/', 'terms/', 'privacy/']) {
      await page.goto(`./${path}`);
      await check(page, path);
    }
  });
}
