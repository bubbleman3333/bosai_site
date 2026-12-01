import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { NOW, fillBasic, samplePng, tab } from './helpers.ts';

async function check(page: Page, label: string) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(r.violations.map((v) => `${label}: ${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

for (const scheme of ['light', 'dark'] as const) {
  test(`axe（${scheme}）: 全画面・ダイアログ・ランディング・規約`, async ({ page }) => {
    test.setTimeout(150_000);
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await page.clock.install({ time: NOW });
    await page.goto('./');
    await check(page, '履歴書（空）');
    await fillBasic(page);
    await page.getByTestId('add-edu').click();
    await page.getByTestId('add-work').click();
    await page.getByTestId('format').getByRole('radio', { name: 'JIS 規格の様式' }).check();
    await check(page, '履歴書（入力あり・JIS）');
    await page.getByTestId('view-preview').click();
    await check(page, 'プレビュー');
    await page.getByTestId('view-edit').click();
    await page.getByTestId('photo-input').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: await samplePng(page) });
    await expect(page.getByTestId('crop-frame')).toBeVisible();
    await check(page, '写真の切り抜き');
    await page.keyboard.press('Escape');
    await page.getByTestId('open-checks').click();
    await check(page, 'チェック');
    await page.keyboard.press('Escape');
    await page.getByTestId('open-print').click();
    await check(page, '印刷');
    await page.keyboard.press('Escape');
    await page.getByTestId('wipe').click();
    await check(page, '消去');
    await page.keyboard.press('Escape');
    await tab(page, '職務経歴書');
    await page.getByTestId('cv-add-job').click();
    await check(page, '職務経歴書');
    await tab(page, '学歴の早見表');
    await check(page, '早見表');
    await tab(page, '文例');
    await page.locator('.ex-card').first().getByRole('button', { name: /に入れる/ }).first().click();
    await page.locator('.ex-card').nth(1).getByRole('button', { name: /に入れる/ }).first().click();
    await check(page, '文例');
    await tab(page, '下書き・保存');
    await check(page, '下書き');
    await page.keyboard.press('?');
    await check(page, 'キーボード');
    await page.keyboard.press('Escape');
    for (const p of ['gakureki-hayamihyou/', 'shiboudouki/', 'menkyo-shikaku/', 'terms/', 'privacy/']) {
      await page.goto(p);
      await check(page, p);
    }
  });
}
