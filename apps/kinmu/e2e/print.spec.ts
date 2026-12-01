import { expect, test } from '@playwright/test';
import { generate, open, tab } from './helpers.ts';

const PX_PER_MM = 96 / 25.4;

test('印刷レイアウト: A4 横は幅 281mm、A3 横は 404mm。広告・ボタンは出さず、@page を用紙に合わせる', async ({ page }) => {
  test.setTimeout(60_000);
  await open(page, 'kaigo/');
  await generate(page);
  await tab(page, '印刷・出力');
  await page.getByLabel('メモ（連絡事項など。印刷の下に出ます）').fill('12/25 は棚卸しです');
  await page.getByLabel('メモ（連絡事項など。印刷の下に出ます）').blur();
  expect(await page.locator('#page-size').evaluate((e) => e.textContent)).toBe('@page{size:A4 landscape;margin:8mm}');
  await page.emulateMedia({ media: 'print' });
  const sheet = page.locator('#print-root .print-sheet');
  await expect(sheet).toBeVisible();
  const w = (await sheet.boundingBox())!.width;
  expect(Math.abs(w - 281 * PX_PER_MM)).toBeLessThan(2);
  const table = (await sheet.locator('.ps-table').boundingBox())!;
  expect(Math.abs(table.width - 281 * PX_PER_MM)).toBeLessThan(2);
  // 1 ページに収まる高さ（210 − 16 = 194mm）
  expect((await sheet.boundingBox())!.height).toBeLessThanOrEqual(194 * PX_PER_MM);
  await expect(sheet.locator('.ps-table tbody tr')).toHaveCount(10);
  await expect(sheet.locator('.ps-note')).toHaveText('12/25 は棚卸しです');
  await expect(sheet.locator('.ps-src')).toContainText('内閣府');
  // 画面の部品は印刷に出ない
  for (const sel of ['.site-header', '#app', '#about', '.site-footer', '.rt', '.ad-slot']) {
    const loc = page.locator(sel).first();
    if (await loc.count()) await expect(loc).toBeHidden();
  }
  // 色つき
  const bg = await sheet.locator('.ps-c').filter({ hasText: '夜' }).first().evaluate((e) => getComputedStyle(e).backgroundColor);
  expect(bg).not.toBe('rgba(0, 0, 0, 0)');

  // A3・白黒
  await page.emulateMedia({ media: 'screen' });
  await page.getByRole('radio', { name: 'A3 横' }).check();
  await page.getByRole('radio', { name: '白黒' }).check();
  await expect.poll(() => page.locator('#page-size').evaluate((e) => e.textContent)).toBe('@page{size:A3 landscape;margin:8mm}');
  await page.emulateMedia({ media: 'print' });
  const w3 = (await sheet.boundingBox())!.width;
  expect(Math.abs(w3 - 404 * PX_PER_MM)).toBeLessThan(2);
  await expect(sheet).toHaveClass(/mono/);
  const bg3 = await sheet.locator('.ps-c').filter({ hasText: '夜' }).first().evaluate((e) => getComputedStyle(e).backgroundColor);
  expect(['rgba(0, 0, 0, 0)', 'rgb(255, 255, 255)', 'rgb(241, 241, 241)']).toContain(bg3);
});

test('PDF: A4 横 1 ページに収まる', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium');
  test.setTimeout(60_000);
  await open(page, 'kaigo/');
  await generate(page);
  const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
  const text = pdf.toString('latin1');
  expect((text.match(/\/Type\s*\/Page[^s]/g) ?? []).length).toBe(1);
  const box = /\/MediaBox\s*\[\s*0 0 ([\d.]+) ([\d.]+)\s*\]/.exec(text)!;
  // A4 横 = 297 × 210mm = 841.9 × 595.3pt
  expect(Math.abs(Number(box[1]) - 841.9)).toBeLessThan(2);
  expect(Math.abs(Number(box[2]) - 595.3)).toBeLessThan(2);
});
