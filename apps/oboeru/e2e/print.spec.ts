import { expect, test } from '@playwright/test';
import { watchExternal } from './helpers.ts';

const MM = 96 / 25.4;

test('印刷: A4（210×297mm）に面付け、裏は左右反転、印刷にはカードだけ', async ({ page }) => {
  const external: string[] = [];
  watchExternal(page, external);
  // サンプル（中学英単語 40 語）で印刷の画面を開く
  await page.goto('insatsu/');
  await expect(page.getByTestId('print-summary')).toHaveText('40 枚 → A4 4 枚（両面 8 ページ）');
  const sheets = page.locator('.sheet');
  await expect(sheets).toHaveCount(8);
  await expect(sheets.nth(0)).toHaveAttribute('data-side', 'front');
  await expect(sheets.nth(1)).toHaveAttribute('data-side', 'back');

  await page.emulateMedia({ media: 'print' });
  // ボタン・説明・タブ・ヘッダーは印刷に出ない
  for (const sel of ['.site-header', '.app-top', '.print-controls', '.seo', '.site-footer', '.hero']) await expect(page.locator(sel).first()).toBeHidden();
  const box = (await sheets.nth(0).boundingBox())!;
  expect(box.width).toBeCloseTo(210 * MM, 0);
  expect(box.height).toBeCloseTo(297 * MM, 0);
  // 1 枚目はページの左上から
  expect(box.x).toBeCloseTo(0, 0);
  expect(box.y).toBeCloseTo(0, 0);
  // 名刺サイズ 91×55mm・2 列 × 5 行・中央
  const front = sheets.nth(0).locator('.pcell');
  await expect(front).toHaveCount(10);
  const f0 = (await front.nth(0).boundingBox())!;
  expect(f0.width).toBeCloseTo(91 * MM, 0);
  expect(f0.height).toBeCloseTo(55 * MM, 0);
  expect(f0.x - box.x).toBeCloseTo(14 * MM, 0);
  expect(f0.y - box.y).toBeCloseTo(11 * MM, 0);
  // 裏: 同じカードが左右反転の位置（長辺とじで重なる）。表の文字と裏の文字
  const backSheet = sheets.nth(1);
  const bbox = (await backSheet.boundingBox())!;
  for (const i of [0, 1, 5]) {
    const fc = (await sheets.nth(0).locator(`[data-index="${i}"]`).boundingBox())!;
    const bc = (await backSheet.locator(`[data-index="${i}"]`).boundingBox())!;
    expect(bc.x - bbox.x).toBeCloseTo(box.width - (fc.x - box.x + fc.width), 0);
    expect(bc.y - bbox.y).toBeCloseTo(fc.y - box.y, 0);
  }
  await expect(sheets.nth(0).locator('[data-index="0"] .pcell-text')).toHaveText('apple');
  await expect(backSheet.locator('[data-index="0"] .pcell-text')).toHaveText('りんご');
  // ページの区切り
  expect(await sheets.nth(0).evaluate((el) => getComputedStyle(el).breakAfter)).toBe('page');

  // サイズの変更・片面（画面で選んで、印刷の寸法を確かめる）
  await page.emulateMedia({ media: 'screen' });
  await page.getByTestId('print-size').selectOption('small');
  await page.getByTestId('print-duplex').uncheck();
  await expect(page.getByTestId('print-summary')).toHaveText('40 枚 → A4 2 枚');
  await expect(sheets).toHaveCount(2);
  await expect(sheets.nth(0).locator('.pcell')).toHaveCount(24);
  await page.emulateMedia({ media: 'print' });
  const s0 = (await sheets.nth(0).locator('.pcell').first().boundingBox())!;
  expect(s0.width).toBeCloseTo(63 * MM, 0);
  expect(s0.height).toBeCloseTo(35 * MM, 0);
  // 画面ではプレビューを縮めて表示する
  await page.emulateMedia({ media: 'screen' });
  expect((await sheets.nth(0).boundingBox())!.width).toBeLessThan(210 * MM);
  expect(external).toEqual([]);
});

test('印刷: 穴埋めのカードは表で穴を隠し、裏で見せる', async ({ page }) => {
  await page.goto('aka-sheet/');
  await page.getByRole('tab', { name: /カード/ }).click();
  await page.getByRole('button', { name: '🖨 印刷' }).click();
  const f = page.locator('.sheet[data-side="front"]').first().locator('[data-index="0"]');
  const b = page.locator('.sheet[data-side="back"]').first().locator('[data-index="0"]');
  await expect(f.locator('.cloze.hidden')).toHaveCount(1);
  await expect(b.locator('.cloze.open')).toHaveText('100');
});
