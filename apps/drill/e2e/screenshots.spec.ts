import { expect, test } from '@playwright/test';
import { open, setSeed, topic } from './helpers.ts';

// スクリーンショットを docs/ に保存する（見た目の確認用。比較はしない）
test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });

test('スマホ幅のスクリーンショット', async ({ page }) => {
  test.setTimeout(90_000);
  await open(page);
  await setSeed(page, 'shot01');
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: 'docs/screenshot-top.png' });
  await page.locator('.preview').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'docs/screenshot-preview.png' });
  await topic(page, '九九');
  await page.getByLabel('問題数').selectOption('10');
  await page.getByTestId('solve-start').click();
  const items = page.locator('.s-q');
  for (let i = 0; i < 10; i++) {
    const m = (await items.nth(i).locator('.expr').textContent())!.match(/(\d)×(\d)/)!;
    await items.nth(i).locator('input.ans-in').fill(String(i === 3 ? 1 : +m[1] * +m[2]));
  }
  await page.getByRole('button', { name: '答え合わせ' }).first().click();
  await page.getByTestId('solve-result').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'docs/screenshot-solve.png' });
});

test.describe('デスクトップ', () => {
  test.use({ viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1 });
  test('デスクトップ（ライト・ダーク）と印刷の紙面', async ({ page }) => {
    test.setTimeout(90_000);
    await open(page, 'hissan/');
    await setSeed(page, 'shot02');
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: 'docs/screenshot-desktop.png' });
    await page.emulateMedia({ colorScheme: 'dark' });
    await open(page, 'tokei/');
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: 'docs/screenshot-desktop-dark.png' });
    await page.emulateMedia({ colorScheme: 'light', media: 'print' });
    const sheets = page.locator('#print-root .sheet');
    await expect(sheets.first()).toBeVisible();
    await sheets.nth(0).screenshot({ path: 'docs/print-tokei.png' });
    await page.emulateMedia({ media: 'screen' });
    for (const [path, file, ans] of [['hissan/', 'print-hissan-answer', 1], ['bunsuu/', 'print-bunsuu', 0], ['okane/', 'print-okane', 0], ['kanji-masu/', 'print-kanji-masu', 0], ['warizan/', 'print-warizan-answer', 1]] as const) {
      await open(page, path);
      if (path === 'warizan/') await page.getByRole('radio', { name: 'ひっ算' }).check();
      if (path === 'kanji-masu/') await page.getByLabel('お手本にする文字（漢字・ひらがな・カタカナ）').fill('山川田林森');
      await page.emulateMedia({ media: 'print' });
      await page.locator('#print-root .sheet').nth(ans).screenshot({ path: `docs/${file}.png` });
      await page.emulateMedia({ media: 'screen' });
    }
  });
});
