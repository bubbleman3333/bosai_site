import { expect, test } from '@playwright/test';
import { MM, expectSize, layout, open, pick, printSheets, tab } from './helpers.ts';

test.describe('印刷レイアウト（寸法とページ数）', () => {
  test('年間 A4 縦: 210×297 mm・1 ページ・12 か月・祝日の一覧。画面の部品と広告は印刷に出ない', async ({ page }) => {
    await open(page);
    const sheets = await printSheets(page);
    await expect(sheets).toHaveCount(1);
    await expectSize(page, 210, 297);
    await expect(sheets.first().locator('section.month')).toHaveCount(12);
    await expect(sheets.first().locator('.hol-line')).toContainText('3/22 振替休日');
    // 印刷では #print-root 以外は表示しない
    await expect(page.locator('.tool')).toBeHidden();
    await expect(page.locator('.site-footer')).toBeHidden();
    await expect(page.locator('.ad-slot')).toHaveCount(0);
    // 余白の内側に収まっている（はみ出さない）
    const sb = (await sheets.first().boundingBox())!;
    const last = (await sheets.first().locator('section.month').last().boundingBox())!;
    expect(last.y + last.height).toBeLessThanOrEqual(sb.y + sb.height - 8 * MM);
  });

  test('年間 A3 横: 420×297 mm', async ({ page }) => {
    await open(page);
    await pick(page, '用紙', 'A3');
    await pick(page, '向き', '横');
    await expect(page.getByTestId('pv-info')).toContainText('420×297 mm');
    await printSheets(page);
    await expectSize(page, 420, 297);
  });

  test('月間 A4 横: 297×210 mm・12 ページ、表紙をつけると 13 ページ。月数 3 なら 3 ページ', async ({ page }) => {
    await open(page);
    await layout(page, '月間');
    await expect(page.getByTestId('pv-info')).toContainText('297×210 mm・全 12 ページ');
    let sheets = await printSheets(page);
    await expect(sheets).toHaveCount(12);
    await expectSize(page, 297, 210);
    await expect(sheets.nth(2).locator('.mh-num')).toHaveText('3');
    await page.emulateMedia({ media: 'screen' });
    await tab(page, 'デザイン');
    await page.getByTestId('cover').check();
    sheets = await printSheets(page);
    await expect(sheets).toHaveCount(13);
    await expect(sheets.first()).toHaveAttribute('data-kind', 'cover');
    await page.emulateMedia({ media: 'screen' });
    await tab(page, 'レイアウト');
    await page.getByTestId('count').selectOption('3');
    await expect(page.getByTestId('pv-info')).toContainText('全 4 ページ');
  });

  test('2 か月 6 ページ・3 か月 4 ページ（A4 縦）', async ({ page }) => {
    await open(page);
    await layout(page, '2 か月');
    await expect(await printSheets(page)).toHaveCount(6);
    await expect(page.locator('#print-root .sheet').first().locator('section.month')).toHaveCount(2);
    await page.emulateMedia({ media: 'screen' });
    await layout(page, '3 か月');
    await expect(await printSheets(page)).toHaveCount(4);
    await expectSize(page, 210, 297);
  });

  test('週間: 2027 年 1 月は 5 週（月曜始まり）、時間の行がある', async ({ page }) => {
    await open(page);
    await layout(page, '週間');
    await pick(page, '週の始まり', '月曜始まり');
    await expect(page.getByTestId('pv-info')).toContainText('297×210 mm・全 5 ページ');
    const sheets = await printSheets(page);
    await expect(sheets).toHaveCount(5);
    await expect(sheets.first().locator('.wday').first()).toHaveAttribute('data-date', '2026-12-28');
    await expect(sheets.first().locator('.hr')).toHaveCount(15);
  });

  test('卓上: はがき横 148×100 mm。折り目つきは A4 縦に 2 面（上は逆さま）', async ({ page }) => {
    await open(page);
    await layout(page, '卓上');
    await printSheets(page);
    await expectSize(page, 148, 100);
    await page.emulateMedia({ media: 'screen' });
    await page.getByTestId('fold').check();
    const sheets = await printSheets(page);
    await expect(sheets).toHaveCount(6);
    await expectSize(page, 210, 297);
    await expect(sheets.first().locator('.desk-card')).toHaveCount(2);
    await expect(sheets.first().locator('.desk-card.flip')).toHaveCount(1);
    await expect(sheets.first().locator('.fold-line')).toBeVisible();
  });

  test('手帳リフィル: バイブル 95×171 mm・6 穴のガイド、M5 は 5 穴', async ({ page }) => {
    await open(page);
    await layout(page, '手帳リフィル');
    await pick(page, '用紙', 'バイブル');
    const sheets = await printSheets(page);
    await expectSize(page, 95, 171);
    await expect(sheets.first().locator('.hole')).toHaveCount(6);
    await page.emulateMedia({ media: 'screen' });
    await pick(page, '用紙', 'M5');
    await printSheets(page);
    await expectSize(page, 62, 105);
    await expect(page.locator('#print-root .sheet').first().locator('.hole')).toHaveCount(5);
  });
});
