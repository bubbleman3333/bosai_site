import { test } from '@playwright/test';
import { makePng, open, setColor, tab } from './helpers.ts';

// スクリーンショットを docs/ に保存する（見た目の確認用。比較はしない）
test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });

test('スマホ幅のスクリーンショット', async ({ page }) => {
  test.setTimeout(90_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  await page.screenshot({ path: 'docs/screenshot-top.png' });
  const panel = page.locator('#tool-panel');
  const shot = async (name: string) => {
    await panel.scrollIntoViewIfNeeded();
    await page.evaluate(() => document.getElementById('tool-panel')!.scrollIntoView());
    await page.screenshot({ path: `docs/screenshot-${name}.png` });
  };
  await shot('convert');
  await tab(page, '配色');
  await shot('scheme');
  await tab(page, 'グラデーション');
  await shot('gradation');
  await tab(page, 'コントラスト');
  await shot('contrast');
  await tab(page, '色覚');
  await shot('cvd');
  await tab(page, '色見本');
  await shot('swatch');
  await tab(page, '画像から');
  const png = await makePng(page, [['#165e83', 0.45], ['#f8b500', 0.25], ['#d7003a', 0.15], ['#fbfaf5', 0.15]]);
  await page.locator('input[type=file]').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: png });
  await shot('image');
  await tab(page, '出力');
  await shot('export');
  await page.goto('wairo/aiiro/');
  await page.screenshot({ path: 'docs/screenshot-wairo-aiiro.png' });
});

test.describe('パソコン幅', () => {
  test.use({ viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1 });
  test('ライトとダーク', async ({ page }) => {
    await open(page);
    await setColor(page, '#165e83');
    await page.screenshot({ path: 'docs/screenshot-desktop.png' });
    await page.emulateMedia({ colorScheme: 'dark' });
    await tab(page, 'コントラスト');
    await page.screenshot({ path: 'docs/screenshot-desktop-dark.png' });
  });
});
