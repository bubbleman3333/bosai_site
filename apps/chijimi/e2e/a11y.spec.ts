import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { openTab, upload } from './helpers.ts';

async function check(page: Page, label: string) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(r.violations.map((v) => `${label}: ${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

for (const scheme of ['light', 'dark'] as const) {
  test(`axe（${scheme}）: 空の状態・各タブ・比較・切り抜き・ダイアログ・ランディング・規約`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await page.goto('./');
    await check(page, 'トップ（空）');
    await upload(page, 'photo-gps.jpg', 'alpha.png');
    await check(page, '比較');
    for (const t of ['圧縮', 'サイズ', '切り抜き・回転', '形式', 'EXIF・名前']) {
      await openTab(page, t);
      if (t === '圧縮') await page.getByTestId('target-on').check();
      if (t === 'サイズ') {
        await page.getByRole('radio', { name: '印刷（cm）' }).check();
        await check(page, 'サイズ（印刷）');
        await page.getByRole('radio', { name: '幅と高さ' }).check();
      }
      if (t === '切り抜き・回転') await page.getByLabel('切り抜く比率（幅:高さ）').selectOption('custom');
      await check(page, t);
    }
    await page.keyboard.press('?');
    await expect(page.getByRole('dialog')).toBeVisible();
    await check(page, 'キー操作ダイアログ');
    await page.keyboard.press('Escape');
    for (const path of ['./mercari/', './shomei-shashin/', './exif-sakujo/', 'terms/', 'privacy/']) {
      await page.goto(path);
      await check(page, path);
    }
  });
}
