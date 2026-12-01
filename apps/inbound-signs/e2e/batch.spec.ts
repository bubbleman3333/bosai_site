import { expect, test, type Page } from '@playwright/test';
import { gotoFresh, pdfPageCount } from './helpers';

async function saveThree(page: Page) {
  await gotoFresh(page, '#/signs');
  await page.locator('[data-sign-id="no-shoes"]').click();
  await page.getByTestId('save-sign').click();
  for (const id of ['no-photo', 'toilet']) {
    await page.locator(`[data-sign-id="${id}"]`).click();
    await page.getByRole('button', { name: '別の掲示物として保存' }).click();
  }
  await expect(page.locator('.saved-list li')).toHaveCount(3);
  for (const box of await page.locator('.saved-pick input').all()) await box.check();
}

test.describe('保存・一括印刷・面付け', () => {
  test('3 枚を一括印刷 → PDF が 3 ページ', async ({ page }) => {
    await saveThree(page);
    await page.getByTestId('batch-preview').click();
    await expect(page.locator('.print-batch .batch-page')).toHaveCount(3);
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('.print-draft')).toHaveCount(0);
    expect(pdfPageCount(await page.pdf({ preferCSSPageSize: true, printBackground: true }))).toBe(3);
  });

  test('4 面付け → 1 ページで、各面が枠内に収まる', async ({ page }) => {
    await saveThree(page);
    await page.locator('input[name=per-sheet][value="4"]').check();
    await page.getByTestId('batch-preview').click();
    await expect(page.locator('.print-batch .impose-page')).toHaveCount(1);
    await expect(page.locator('.print-batch .impose-cell')).toHaveCount(3);
    const bad = await page.$$eval('.print-batch .sign-line', (ls) =>
      ls.filter((l) => (l as HTMLElement).scrollHeight > (l as HTMLElement).clientHeight + 1).map((l) => (l as HTMLElement).lang),
    );
    expect(bad).toEqual([]);
    await page.emulateMedia({ media: 'print' });
    expect(pdfPageCount(await page.pdf({ preferCSSPageSize: true, printBackground: true }))).toBe(1);
    // 同じものを並べる: 3 枚 × 4 面 → 3 ページ
    await page.emulateMedia({ media: 'screen' });
    await page.getByTestId('batch-preview').click(); // 閉じる
    await page.locator('input[name=impose-mode][value=repeat]').check();
    await page.getByTestId('batch-preview').click();
    await expect(page.locator('.print-batch .impose-page')).toHaveCount(3);
    await expect(page.locator('.print-batch .impose-cell')).toHaveCount(12);
  });

  test('用紙設定が違うものは一括印刷で一緒に選べない。保存した掲示物を再編集できる', async ({ page }) => {
    await gotoFresh(page, '#/signs');
    await page.getByTestId('save-sign').click();
    await page.locator('input[name=paper][value=A5]').check();
    await page.getByRole('button', { name: '別の掲示物として保存' }).click();
    const boxes = page.locator('.saved-pick input');
    await boxes.nth(0).check();
    await expect(boxes.nth(1)).toBeDisabled();
    // 再編集
    await page.locator('.saved-list li').nth(0).getByRole('button', { name: /を編集/ }).click();
    await expect(page.locator('input[name=paper][value=A4]')).toBeChecked();
    await page.reload();
    await expect(page.locator('.saved-list li')).toHaveCount(2);
  });
});
