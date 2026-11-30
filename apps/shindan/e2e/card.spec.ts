import { readFileSync } from 'node:fs';
import { test, expect, answerAll, plan, pngSize } from './helpers';

test('4. 結果カードの PNG がダウンロードでき、寸法が正しい', async ({ page }) => {
  await answerAll(page, plan('say', 'buy'));
  const btn = page.getByRole('button', { name: '画像をダウンロード' });
  await expect(btn).toBeEnabled();
  const [dl] = await Promise.all([page.waitForEvent('download'), btn.click()]);
  expect(dl.suggestedFilename()).toBe('oshikatsu-ikimono-say-buy.png');
  const buf = readFileSync((await dl.path())!);
  expect(pngSize(buf)).toEqual({ width: 1080, height: 1350 });
});
