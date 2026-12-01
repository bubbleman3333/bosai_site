import { expect, test } from '@playwright/test';
import { existsSync } from 'node:fs';

// Chromium の偽のカメラ（テスト用の映像）で、撮影から編集画面までを確かめる
const executablePath = process.env.PW_CHROMIUM_PATH || (existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined);
test.use({
  launchOptions: { ...(executablePath ? { executablePath } : {}), args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] },
  permissions: ['camera'],
});

test('カメラで撮影（ガイド枠・タイマー）→ 編集画面。撮影後はカメラを止める', async ({ page }) => {
  const external: string[] = [];
  page.on('request', (r) => {
    if (!r.url().startsWith('http://localhost')) external.push(r.url());
  });
  await page.goto('./passport/');
  await page.getByRole('button', { name: 'カメラで撮影' }).click();
  const dlg = page.getByRole('dialog', { name: 'カメラで撮影' });
  await expect(dlg).toBeVisible();
  await expect(dlg.locator('.camera-guide')).toBeVisible();
  // ガイド枠はパスポート（35:45）の比率
  const box = (await dlg.locator('.camera-guide').boundingBox())!;
  expect(box.width / box.height).toBeCloseTo(35 / 45, 1);
  await expect(dlg.getByRole('button', { name: '撮影する' })).toBeEnabled({ timeout: 10_000 });
  await dlg.getByLabel('タイマー').selectOption('3');
  await dlg.getByRole('button', { name: '撮影する' }).click();
  await expect(dlg.locator('.camera-count')).toHaveText(/[123]/);
  await expect(page.getByTestId('editor')).toBeVisible({ timeout: 8000 });
  await expect(dlg).toBeHidden();
  const live = await page.evaluate(() => [...document.querySelectorAll('video')].flatMap((v) => ((v.srcObject as MediaStream | null)?.getTracks() ?? []).filter((t) => t.readyState === 'live')).length);
  expect(live).toBe(0);
  expect(external).toEqual([]);
});
