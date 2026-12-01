import { expect, test } from '@playwright/test';
import { open, tool } from './helpers.ts';

// スクリーンショットを docs/ に保存する（見た目の確認用。比較はしない）
test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });

test('スマホ幅のスクリーンショット', async ({ page }) => {
  test.setTimeout(90_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  await page.screenshot({ path: 'docs/screenshot-top.png' });
  await page.locator('#pw-opt-h').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'docs/screenshot-options.png' });
  await tool(page, 'パスフレーズ');
  await page.screenshot({ path: 'docs/screenshot-passphrase.png' });
  await tool(page, '強度チェック');
  await page.getByLabel('調べるパスワード').fill('Sakura1990!');
  await page.getByRole('button', { name: '表示' }).click();
  await page.locator('#ck-meter').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'docs/screenshot-check.png' });
  await page.locator('#ck-adv-h').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'docs/screenshot-check-advice.png' });
  await tool(page, 'ファイル');
  await page.locator('#fh-file').setInputFiles({ name: 'ubuntu-26.04-desktop-amd64.iso', mimeType: 'application/octet-stream', buffer: Buffer.alloc(200_000, 1) });
  await expect(page.getByTestId('digest-SHA-256')).not.toHaveText('…');
  await page.screenshot({ path: 'docs/screenshot-file.png' });
  await tool(page, 'UUID・ULID');
  await page.getByRole('radio', { name: 'UUID v7（時刻順）' }).click();
  await page.screenshot({ path: 'docs/screenshot-uuid.png' });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await tool(page, 'パスワード');
  await page.screenshot({ path: 'docs/screenshot-dark.png' });
});

test.describe('パソコン幅', () => {
  test.use({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  test('パソコン幅のスクリーンショット', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page);
    await page.screenshot({ path: 'docs/screenshot-desktop.png' });
    await tool(page, 'ハッシュ');
    await page.getByLabel('ハッシュを計算する文字列（UTF-8）').fill('hello');
    await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
    await page.screenshot({ path: 'docs/screenshot-desktop-dark.png' });
  });
});
