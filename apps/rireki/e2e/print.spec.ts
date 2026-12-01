import { expect, test, type Page } from '@playwright/test';
import { NOW, field, fillBasic } from './helpers.ts';

const MM = 96 / 25.4;

/** PDF の各ページの大きさ（pt）。MediaBox を読む */
function pdfPages(buf: Buffer): { w: number; h: number }[] {
  const s = buf.toString('latin1');
  const out: { w: number; h: number }[] = [];
  for (const m of s.matchAll(/\/Type\s*\/Page[^s][\s\S]*?\/MediaBox\s*\[\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\]/g)) {
    out.push({ w: +m[3] - +m[1], h: +m[4] - +m[2] });
  }
  return out;
}
const pt = (mm: number) => (mm / 25.4) * 72;

async function setup(page: Page) {
  await page.clock.install({ time: NOW });
  await page.goto('./');
  await fillBasic(page);
  await page.getByTestId('add-edu').click();
  await field(page, 'edu.0.y').fill('2016');
  await field(page, 'edu.0.m').selectOption('3');
  await field(page, 'edu.0').fill('千代田区立千代田中学校 卒業');
  await field(page, 'motivation').fill('貴社の事業に関心があり志望しました。');
}

test('印刷: 紙面だけが出て、A4 の実寸（210×297mm）で 2 枚。広告・画面の部品は出ない', async ({ page }) => {
  await setup(page);
  await page.emulateMedia({ media: 'print' });
  const root = page.locator('#print-root');
  await expect(root).toBeVisible();
  await expect(page.locator('#app')).toBeHidden();
  await expect(page.locator('.site-footer')).toBeHidden();
  await expect(page.locator('#rt')).toBeHidden();
  await expect(page.locator('.ad-slot:visible')).toHaveCount(0);
  const sheets = root.locator('.sheet');
  await expect(sheets).toHaveCount(2);
  for (const i of [0, 1]) {
    const b = (await sheets.nth(i).boundingBox())!;
    expect(b.width).toBeCloseTo(210 * MM, 0);
    expect(b.height).toBeCloseTo(297 * MM, 0);
  }
  // 写真の枠は縦 40mm × 横 30mm
  const ph = (await root.locator('.photo').boundingBox())!;
  expect(ph.width).toBeCloseTo(30 * MM, 0);
  expect(ph.height).toBeCloseTo(40 * MM, 0);
  await expect(root.locator('.name-val')).toHaveText('山田 花子');
  // 中身が紙からはみ出していない
  const over = await sheets.evaluateAll((els) => els.map((el) => [...el.querySelectorAll('*')].some((c) => c.getBoundingClientRect().bottom > el.getBoundingClientRect().bottom + 0.5)));
  expect(over).toEqual([false, false]);
  // @page の大きさ
  expect(await page.locator('#rk-page').textContent()).toContain('210mm 297mm');
});

test('PDF: A4 は 595×842pt で 2 ページ、B5 は JIS B5（182×257mm）で 2 ページ、職務経歴書は A4', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'PDF は Chromium だけ');
  await setup(page);
  let pages = pdfPages(await page.pdf({ preferCSSPageSize: true, printBackground: true }));
  expect(pages).toHaveLength(2);
  for (const p of pages) {
    expect(Math.abs(p.w - pt(210))).toBeLessThan(2);
    expect(Math.abs(p.h - pt(297))).toBeLessThan(2);
  }
  await page.getByTestId('paper').getByRole('radio', { name: 'B5' }).check();
  await expect.poll(() => page.locator('#rk-page').textContent()).toContain('182mm 257mm');
  await page.emulateMedia({ media: 'print' });
  const b = (await page.locator('#print-root .sheet').first().boundingBox())!;
  expect(b.width).toBeCloseTo(182 * MM, 0);
  expect(b.height).toBeCloseTo(257 * MM, 0);
  await page.emulateMedia({ media: null });
  pages = pdfPages(await page.pdf({ preferCSSPageSize: true, printBackground: true }));
  expect(pages).toHaveLength(2);
  for (const p of pages) {
    expect(Math.abs(p.w - pt(182))).toBeLessThan(2);
    expect(Math.abs(p.h - pt(257))).toBeLessThan(2);
  }
  // 職務経歴書
  await page.getByRole('tab', { name: '職務経歴書' }).click();
  await field(page, 'cv.summary').fill('要約です。');
  await expect(page.locator('#print-root')).toHaveAttribute('data-doc', 'cv');
  pages = pdfPages(await page.pdf({ preferCSSPageSize: true, printBackground: true }));
  expect(pages.length).toBeGreaterThanOrEqual(1);
  expect(Math.abs(pages[0].w - pt(210))).toBeLessThan(2);
  expect(Math.abs(pages[0].h - pt(297))).toBeLessThan(2);
});

test('印刷の案内ダイアログから印刷を呼ぶ（window.print）', async ({ page }) => {
  await setup(page);
  await page.evaluate(() => {
    (window as unknown as { __printed: number }).__printed = 0;
    window.print = () => {
      (window as unknown as { __printed: number }).__printed += 1;
    };
  });
  await page.getByTestId('open-print').click();
  await expect(page.getByTestId('print-dialog')).toContainText('PDF に保存');
  await page.getByTestId('print-resume').click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __printed: number }).__printed)).toBe(1);
  await page.keyboard.press('Control+p');
  await expect.poll(() => page.evaluate(() => (window as unknown as { __printed: number }).__printed)).toBe(2);
});
