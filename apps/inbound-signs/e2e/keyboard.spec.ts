import { expect, test, type Page } from '@playwright/test';
import { seedStorage } from './helpers';

/** Tab キーだけで selector の要素にフォーカスを移す */
async function tabTo(page: Page, selector: string, max = 400): Promise<void> {
  for (let i = 0; i < max; i++) {
    await page.keyboard.press('Tab');
    if (await page.evaluate((sel) => document.activeElement?.matches(sel) ?? false, selector)) return;
  }
  throw new Error(`Tab で ${selector} に到達できませんでした`);
}

test.beforeEach(async ({ page }) => {
  // 印刷ダイアログは開かず、呼ばれた回数だけ数える
  await page.addInitScript(() => {
    (window as unknown as { __prints: number }).__prints = 0;
    window.print = () => {
      (window as unknown as { __prints: number }).__prints++;
    };
  });
});

test('キーボードだけで掲示物を選んで印刷できる', async ({ page }) => {
  await seedStorage(page, '#/signs');
  await tabTo(page, '[data-sign-id="cash-only"]');
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-sign-id="cash-only"]')).toHaveAttribute('aria-pressed', 'true');
  await tabTo(page, '.print-btn');
  await page.keyboard.press('Enter');
  expect(await page.evaluate(() => (window as unknown as { __prints: number }).__prints)).toBe(1);
});

test('キーボードだけでメニューの品目を入れて QR を作れる', async ({ page }) => {
  await seedStorage(page, '#/signs');
  await tabTo(page, 'nav.tabs a[href="#/menu"]');
  await page.keyboard.press('Enter');
  await tabTo(page, '[data-testid=add-item]');
  await page.keyboard.press('Enter');
  await tabTo(page, '.item-row input[name=ja]');
  await page.keyboard.type('ざるそば');
  await tabTo(page, '.item-row input[data-allergen=buckwheat]');
  await page.keyboard.press('Space');
  await expect(page.locator('.item-row input[data-allergen=buckwheat]')).toBeChecked();
  await expect(page.locator('.qr-panel img.qr-img').first()).toHaveAttribute('src', /^data:image\/svg/);
  await tabTo(page, '[data-testid=open-viewer]');
});

test('事前登録ダイアログは Esc で閉じ、フォーカスが戻る', async ({ page }) => {
  await seedStorage(page, '#/signs');
  await tabTo(page, '.app-header .btn-accent');
  await page.keyboard.press('Enter');
  const dlg = page.getByRole('dialog');
  await expect(dlg).toBeVisible();
  // ダイアログの中にフォーカスがある
  expect(await page.evaluate(() => !!document.activeElement?.closest('dialog'))).toBe(true);
  await page.keyboard.press('Escape');
  await expect(dlg).toBeHidden();
  expect(await page.evaluate(() => document.activeElement?.classList.contains('btn-accent'))).toBe(true);
});
