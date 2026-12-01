import { expect, test } from '@playwright/test';
import { NOW, makeWeek, tab } from './helpers.ts';

// A4 縦（210 × 297 mm）を 96dpi の CSS ピクセルにすると 793.7 × 1122.5。余白 12mm（45.4px）を引いた中に収まる
const A4 = { w: 793.7, h: 1122.5, m: 45.4 };

test('印刷: 1 週間の献立表は A4 縦 1 枚に収まり、広告・ボタン・説明は出ない', async ({ page }) => {
  await page.clock.install({ time: NOW });
  // 印刷できる範囲（A4 から余白を引いた大きさ）の画面で、はみ出さないか確かめる
  const area = { w: Math.floor(A4.w - 2 * A4.m), h: Math.floor(A4.h - 2 * A4.m) };
  await page.setViewportSize({ width: area.w, height: area.h });
  await page.goto('./');
  await makeWeek(page, 1234);
  await page.emulateMedia({ media: 'print' });
  const sheet = page.locator('.print-sheet[data-kind="week"]');
  await expect(sheet).toBeVisible();
  await expect(sheet.locator('tbody tr')).toHaveCount(7);
  await expect(sheet).toContainText('献立番号 1234');
  for (const sel of ['.tabs', '#panel', '.site-header', '.seo', '.site-footer', '.ad-slot', '.print-sheet[data-kind="shop"]']) await expect(page.locator(sel).first()).toBeHidden();
  const box = (await sheet.boundingBox())!;
  expect(box.width).toBeLessThanOrEqual(area.w);
  expect(box.y + box.height).toBeLessThanOrEqual(area.h);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(area.w);
  // PDF にしても 1 ページ・A4 の大きさ
  await page.emulateMedia({ media: null });
  const pdf = (await page.pdf({ preferCSSPageSize: true, printBackground: true, path: process.env.PDF_OUT })).toString('latin1');
  expect((pdf.match(/\/Type\s*\/Page[^s]/g) ?? []).length).toBe(1);
  const mb = pdf.match(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/)!;
  expect(Math.round(Number(mb[1]))).toBe(595); // 210mm = 595pt
  expect(Math.round(Number(mb[2]))).toBe(842); // 297mm = 842pt
});

test('印刷: ダークモードでも白い紙に黒い文字。買い物リストの画面では買い物リストを印刷', async ({ page }) => {
  await page.clock.install({ time: NOW });
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('./');
  await makeWeek(page, 1234);
  await tab(page, '買い物');
  await page.emulateMedia({ media: 'print', colorScheme: 'dark' });
  const shop = page.locator('.print-sheet[data-kind="shop"]');
  await expect(shop).toBeVisible();
  await expect(page.locator('.print-sheet[data-kind="week"]')).toBeHidden();
  expect(await shop.locator('li').count()).toBeGreaterThan(10);
  const c = await page.evaluate(() => [getComputedStyle(document.body).backgroundColor, getComputedStyle(document.body).color]);
  expect(c).toEqual(['rgb(255, 255, 255)', 'rgb(0, 0, 0)']);
});
