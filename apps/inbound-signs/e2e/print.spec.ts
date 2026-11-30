import { expect, test } from '@playwright/test';
import { gotoFresh, makeSampleMenu, pdfPageCount } from './helpers';

test.describe('印刷', () => {
  for (const id of ['no-shoes', 'wifi', 'table-charge', 'no-tattoo']) {
    test(`掲示物 ${id} は A4／A5 × 縦／横で 1 ページ`, async ({ page }) => {
      await gotoFresh(page, '#/signs');
      await page.locator(`[data-sign-id="${id}"]`).click();
      for (const paper of ['A4', 'A5']) {
        for (const orient of ['portrait', 'landscape']) {
          await page.locator(`input[name=paper][value=${paper}]`).check();
          await page.locator(`input[name=orient][value=${orient}]`).check();
          await page.emulateMedia({ media: 'print' });
          const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
          await page.emulateMedia({ media: 'screen' });
          expect(pdfPageCount(pdf), `${paper} ${orient}`).toBe(1);
        }
      }
    });
  }

  test('メニュー印刷に QR と免責が入り、3 品なら 1 ページ', async ({ page }) => {
    await makeSampleMenu(page);
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('.menu-sheet .menu-qr img').first()).toBeVisible();
    await expect(page.locator('.menu-sheet')).toContainText('最終確認は店舗の責任');
    const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
    expect(pdfPageCount(pdf)).toBe(1);
  });
});
