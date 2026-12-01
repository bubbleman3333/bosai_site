import { expect, test, type Page } from '@playwright/test';
import { gotoFresh, pdfPageCount } from './helpers';

async function overflowing(page: Page): Promise<string[]> {
  return page.$$eval('.print-draft .sign-line', (lines) =>
    lines
      .filter((l) => {
        const el = l as HTMLElement;
        const parts = [...el.querySelectorAll<HTMLElement>('.sign-title, .sign-body')];
        return el.scrollHeight > el.clientHeight + 1 || parts.some((p) => p.scrollWidth > p.clientWidth + 1);
      })
      .map((l) => `${(l.closest('.sign-block') as HTMLElement).dataset.block}:${(l as HTMLElement).lang}`),
  );
}

async function blocksFitInSheet(page: Page): Promise<boolean> {
  return page.$eval('.print-draft .sign-sheet', (sheet) => {
    const s = sheet.getBoundingClientRect();
    return [...sheet.querySelectorAll('.sign-block, .sign-shop')].every((b) => b.getBoundingClientRect().bottom <= s.bottom + 1);
  });
}

test.describe('組み合わせ掲示物', () => {
  test('4 ブロック × 5 言語が A4 縦の枠内に収まり、1 ページで印刷される', async ({ page }) => {
    await gotoFresh(page, '#/signs');
    await page.locator('[data-sign-id="no-video"]').click(); // 長い文のテンプレート
    for (const id of ['no-tattoo', 'one-order-each', 'flush-paper']) {
      await page.getByTestId('add-block').click();
      await page.locator(`[data-sign-id="${id}"]`).click();
    }
    await expect(page.locator('.print-draft .sign-block')).toHaveCount(4);
    await expect(page.locator('.print-draft .sign-line')).toHaveCount(20);
    expect(await overflowing(page)).toEqual([]);
    expect(await blocksFitInSheet(page)).toBe(true);
    await expect(page.getByTestId('add-block')).toBeDisabled();
    await page.emulateMedia({ media: 'print' });
    expect(pdfPageCount(await page.pdf({ preferCSSPageSize: true, printBackground: true }))).toBe(1);
  });

  test('プリセット 6 個すべてが A4／A5 × 縦／横で収まる', async ({ page }) => {
    await gotoFresh(page, '#/signs');
    await page.locator('details.presets > summary').click();
    const ids = await page.locator('[data-preset]').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.preset!));
    expect(ids).toHaveLength(6);
    const bad: string[] = [];
    for (const id of ids) {
      await page.locator(`[data-preset="${id}"]`).click();
      for (const paper of ['A4', 'A5']) {
        for (const orient of ['portrait', 'landscape']) {
          await page.locator(`input[name=paper][value=${paper}]`).check();
          await page.locator(`input[name=orient][value=${orient}]`).check();
          const o = await overflowing(page);
          if (o.length || !(await blocksFitInSheet(page))) bad.push(`${id} ${paper} ${orient}: ${o.join(',')}`);
        }
      }
    }
    expect(bad).toEqual([]);
  });

  test('自由記入は翻訳せず、入力した言語だけを出す', async ({ page }) => {
    await gotoFresh(page, '#/signs');
    await page.getByTestId('add-custom').click();
    await expect(page.locator('.custom-editor .notice')).toContainText('自由記入は翻訳されません');
    await page.locator('input[name=custom-ja]').fill('本日は貸切営業です');
    await page.locator('input[name=custom-en]').fill('Closed for a private event today');
    const custom = page.locator('.print-draft .sign-block[data-block="custom"]');
    await expect(custom.locator('.sign-line')).toHaveCount(2);
    await expect(custom.locator('.sign-line[lang=ja]')).toContainText('本日は貸切営業です');
    await expect(custom.locator('.sign-line[lang=en]')).toContainText('Closed for a private event today');
    expect(await overflowing(page)).toEqual([]);
  });
});
