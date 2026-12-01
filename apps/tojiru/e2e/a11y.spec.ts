import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { FX, openTab, upload } from './helpers.ts';

async function check(page: Page, label: string) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(r.violations.map((v) => `${label}: ${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

for (const scheme of ['light', 'dark'] as const) {
  test(`axe（${scheme}）: 空の状態・ページ一覧・各タブ・ダイアログ・ランディング・規約`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await page.goto('./');
    await check(page, 'トップ（空）');
    await upload(page, ['a4-3p.pdf', 'chapters-6p.pdf', 'photo.jpg'], 10);
    await page.getByTestId('page').nth(1).locator('input.sel').click();
    await check(page, 'ページ一覧');
    for (const t of ['結合・保存', '分割', '画像→PDF', 'PDF→画像', '番号・透かし', '情報・軽量化']) {
      await openTab(page, t);
      if (t === '分割') {
        await page.getByRole('radio', { name: '一覧で区切る' }).check();
        await page.getByTestId('cut').first().click();
      }
      if (t === '画像→PDF') await page.getByRole('radio', { name: '4', exact: true }).check();
      if (t === '番号・透かし') {
        await page.getByTestId('numbers-on').check();
        await page.getByTestId('wm-on').check();
      }
      if (t === '情報・軽量化') await page.getByRole('radio', { name: '強（容量優先）' }).check();
      await check(page, t);
    }
    await page.keyboard.press('?');
    await expect(page.getByRole('dialog')).toBeVisible();
    await check(page, 'キー操作ダイアログ');
    await page.keyboard.press('Escape');
    await page.locator('#file-input').setInputFiles([FX('secret.pdf')]);
    await expect(page.getByRole('dialog', { name: 'パスワードを入れて開く' })).toBeVisible();
    await check(page, 'パスワード');
    await page.keyboard.press('Escape');
    for (const path of ['./ketsugou/', './gazou-pdf/', './keiryouka/', 'terms/', 'privacy/']) {
      await page.goto(path);
      await check(page, path);
    }
  });
}
