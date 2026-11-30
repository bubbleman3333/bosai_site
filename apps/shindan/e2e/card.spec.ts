import { readFileSync } from 'node:fs';
import { test, expect, answerAll, plan, pngSize } from './helpers';

test('4. 結果カード: 3 デザイン × 2 サイズで PNG が落ち、寸法が正しい', async ({ page }) => {
  test.setTimeout(90_000);
  await answerAll(page, plan('say', 'buy'));
  const themes = [
    ['pop', 'ポップ'],
    ['milky', 'ミルキー'],
    ['sticker', 'ステッカー'],
  ];
  const sizes = [
    ['feed', '投稿用 4:5', 1080, 1350],
    ['story', 'ストーリーズ 9:16', 1080, 1920],
  ] as const;
  const btn = page.getByRole('button', { name: '画像をダウンロード' });
  for (const [theme, themeLabel] of themes) {
    await page.getByTestId('card-theme').getByRole('radio', { name: themeLabel }).click();
    for (const [size, sizeLabel, w, h] of sizes) {
      await page.getByTestId('card-size').getByRole('radio', { name: sizeLabel }).click();
      await expect(page.locator('canvas.card-preview[data-ready="1"]')).toHaveAttribute('data-theme', theme);
      await expect(btn).toBeEnabled();
      const [dl] = await Promise.all([page.waitForEvent('download'), btn.click()]);
      expect(dl.suggestedFilename()).toBe(`oshikatsu-ikimono-say-buy-${theme}-${size}.png`);
      expect(pngSize(readFileSync((await dl.path())!))).toEqual({ width: w, height: h });
    }
  }
  const events = await page.evaluate(() => window.dataLayer!.filter((e) => e.event === 'card_download'));
  expect(events).toHaveLength(6);
  expect(events[5]).toMatchObject({ type: 'say-buy', theme: 'sticker', size: 'story' });
  // デザインの選択は保存される
  await page.reload();
  await expect(page.getByTestId('card-theme').getByRole('radio', { name: 'ステッカー' })).toHaveAttribute('aria-checked', 'true');
});

test('4. デザインのチップは矢印キーで切り替えられる', async ({ page }) => {
  await answerAll(page, plan('go', 'dig'));
  await page.getByTestId('card-theme').getByRole('radio', { name: 'ポップ' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByTestId('card-theme').getByRole('radio', { name: 'ミルキー' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByTestId('card-theme').getByRole('radio', { name: 'ミルキー' })).toBeFocused();
});
