import { expect, test, type Page } from '@playwright/test';
import { MM, level, open, setSeed, topic } from './helpers.ts';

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
/** Chromium は紙の大きさを px 単位に丸めるので 1pt まで許す */
const near = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThan(1);

async function noOverflow(page: Page) {
  return page.locator('#print-root .sheet').evaluateAll((els) =>
    els.map((el) => {
      const r = el.getBoundingClientRect();
      return [...el.querySelectorAll('.q, .masu-cell, .sh-foot')].some((c) => {
        const b = c.getBoundingClientRect();
        return b.bottom > r.bottom + 0.5 || b.right > r.right + 0.5;
      });
    }),
  );
}

test('印刷: 紙面だけが出て、A4 の実寸（210×297mm）。答えのページが続く。広告・画面の部品は出ない', async ({ page }) => {
  await open(page);
  await setSeed(page, 'print1');
  await page.getByLabel('問題数').selectOption('20');
  await page.emulateMedia({ media: 'print' });
  const root = page.locator('#print-root');
  await expect(root).toBeVisible();
  await expect(page.locator('#app')).toBeHidden();
  await expect(page.locator('.site-header')).toBeHidden();
  await expect(page.locator('.site-footer')).toBeHidden();
  await expect(page.locator('#rt')).toBeHidden();
  await expect(page.locator('.ad-slot:visible')).toHaveCount(0);
  const sheets = root.locator('.sheet');
  await expect(sheets).toHaveCount(2);
  await expect(sheets.nth(0)).toHaveAttribute('data-testid', 'problem-sheet');
  await expect(sheets.nth(1)).toHaveAttribute('data-testid', 'answer-sheet');
  for (const i of [0, 1]) {
    const b = (await sheets.nth(i).boundingBox())!;
    expect(b.width).toBeCloseTo(210 * MM, 0);
    expect(b.height).toBeCloseTo(297 * MM, 0);
  }
  expect(await noOverflow(page)).toEqual([false, false]);
  await expect(sheets.nth(0).locator('.q')).toHaveCount(20);
  await expect(sheets.nth(0).locator('.sh-foot')).toContainText('シード: print1');
  // 紙面はダークモードでも白
  expect(await sheets.nth(0).evaluate((el) => getComputedStyle(el).backgroundColor)).toBe('rgb(255, 255, 255)');
  expect(await page.locator('#drill-page').textContent()).toContain('210mm 297mm');
});

test('PDF: A4 縦は 595×842pt、B5 は JIS B5（182×257mm）、横向き、問題が多いと複数ページ', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'PDF は Chromium だけ');
  await open(page);
  await page.getByLabel('問題数').selectOption('20');
  let pages = pdfPages(await page.pdf({ preferCSSPageSize: true, printBackground: true }));
  expect(pages).toHaveLength(2);
  near(pages[0].w, pt(210));
  near(pages[0].h, pt(297));
  await page.getByRole('radio', { name: 'B5', exact: true }).check();
  pages = pdfPages(await page.pdf({ preferCSSPageSize: true, printBackground: true }));
  expect(pages).toHaveLength(2);
  near(pages[0].w, pt(182));
  near(pages[0].h, pt(257));
  await page.getByRole('radio', { name: '横', exact: true }).check();
  pages = pdfPages(await page.pdf({ preferCSSPageSize: true, printBackground: true }));
  near(pages[0].w, pt(257));
  near(pages[0].h, pt(182));
  // 100 問・A4 縦・答えなし → 紙面の枚数どおりのページ数
  await page.getByRole('radio', { name: 'A4', exact: true }).check();
  await page.getByRole('radio', { name: '縦', exact: true }).check();
  await page.getByLabel('答えのページをつける').uncheck();
  await page.getByLabel('問題数').selectOption('100');
  const n = await page.locator('#print-root .sheet').count();
  expect(n).toBeGreaterThan(1);
  pages = pdfPages(await page.pdf({ preferCSSPageSize: true, printBackground: true }));
  expect(pages).toHaveLength(n);
});

test('いろいろな単元が紙からはみ出さない（筆算・時計・お金・文章題・分数・マス目、A4/B5・縦横）', async ({ page }) => {
  test.setTimeout(90_000);
  await open(page);
  await page.getByLabel('問題数').selectOption('40');
  const cases: [string, string | null][] = [['かけ算', 'mul-32'], ['わり算', 'div-32'], ['時計', 'clock-3a'], ['お金', 'money-3a'], ['文章題', 'word-3b'], ['分数', 'frac-4a'], ['小数', 'dec-4a'], ['単位', 'unit-3d'], ['マス目', null]];
  for (const [t, lv] of cases) {
    await topic(page, t);
    if (lv) await level(page, lv);
    for (const paper of ['A4', 'B5']) {
      await page.getByRole('radio', { name: paper, exact: true }).check();
      for (const o of ['縦', '横']) {
        await page.getByRole('radio', { name: o, exact: true }).check();
        await page.emulateMedia({ media: 'print' });
        const over = await noOverflow(page);
        expect(over.every((x) => !x), `${t} ${paper}${o}`).toBe(true);
        await page.emulateMedia({ media: 'screen' });
      }
    }
  }
});

test('印刷の案内ダイアログから印刷を呼ぶ（window.print）', async ({ page }) => {
  await page.addInitScript(() => {
    (window as unknown as { __printed: number }).__printed = 0;
    window.print = () => {
      (window as unknown as { __printed: number }).__printed += 1;
    };
  });
  await open(page);
  await page.getByTestId('print').click();
  await expect(page.getByRole('dialog', { name: '印刷・PDF に保存' })).toContainText('PDF に保存');
  await page.getByTestId('print-go').click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __printed: number }).__printed)).toBe(1);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.locator('.pv-info').click();
  await page.keyboard.press('p');
  await expect.poll(() => page.evaluate(() => (window as unknown as { __printed: number }).__printed)).toBe(2);
});
