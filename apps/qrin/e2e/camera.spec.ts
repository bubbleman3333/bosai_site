import { expect, test } from '@playwright/test';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { makeMatrix } from '../src/lib/qr.ts';

/**
 * Chromium の偽カメラに QR コードの映像（Y4M）を流して、getUserMedia からの読み取りを確かめる。
 */
const TEXT = 'https://example.com/camera?seat=12';
const W = 320;
const H = 240;

function y4m(): string {
  const dir = join(tmpdir(), 'qrin-e2e');
  mkdirSync(dir, { recursive: true });
  const file = join(dir, 'qr.y4m');
  if (existsSync(file)) return file;
  const m = makeMatrix(TEXT, 'M');
  const cell = 6;
  const side = (m.size + 8) * cell;
  const ox = Math.floor((W - side) / 2);
  const oy = Math.floor((H - side) / 2);
  const y = Buffer.alloc(W * H, 200); // 少し暗い背景
  for (let r = 0; r < side; r++) for (let c = 0; c < side; c++) y[(oy + r) * W + ox + c] = 250;
  for (let r = 0; r < m.size; r++)
    for (let c = 0; c < m.size; c++)
      if (m.dark[r * m.size + c])
        for (let dy = 0; dy < cell; dy++) for (let dx = 0; dx < cell; dx++) y[(oy + (r + 4) * cell + dy) * W + ox + (c + 4) * cell + dx] = 20;
  const uv = Buffer.alloc((W / 2) * (H / 2) * 2, 128);
  const frame = Buffer.concat([Buffer.from('FRAME\n'), y, uv]);
  const head = Buffer.from(`YUV4MPEG2 W${W} H${H} F10:1 Ip A1:1 C420jpeg\n`);
  writeFileSync(file, Buffer.concat([head, frame, frame, frame]));
  return file;
}

const executablePath = process.env.PW_CHROMIUM_PATH || (existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined);
test.use({
  launchOptions: {
    ...(executablePath ? { executablePath } : {}),
    args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${y4m()}`],
  },
  permissions: ['camera'],
});

test('カメラ（getUserMedia）から読み取り、読み取ったら止まる', async ({ page }) => {
  await page.goto('./yomitori/');
  await page.getByRole('button', { name: 'カメラで読み取る' }).click();
  const r = page.locator('[data-testid=result][data-type=url]').first();
  await expect(r).toBeVisible({ timeout: 15_000 });
  await expect(r).toContainText('カメラ');
  await expect(r.getByTestId('raw')).toHaveText(TEXT);
  // 「続けて読み取る」がオフなので、1 回読んだらカメラを止める
  await expect(page.getByRole('button', { name: 'カメラで読み取る' })).toBeVisible();
  await expect(page.getByTestId('video')).toBeHidden();
  const tracks = await page.getByTestId('video').evaluate((v: HTMLVideoElement) => (v.srcObject as MediaStream | null)?.getTracks().filter((t) => t.readyState === 'live').length ?? 0);
  expect(tracks).toBe(0);
});

test('タブを切り替えるとカメラを止める', async ({ page }) => {
  await page.goto('./yomitori/');
  await page.getByLabel('続けて読み取る').check();
  await page.getByRole('button', { name: 'カメラで読み取る' }).click();
  await expect(page.getByRole('button', { name: 'カメラを止める' })).toBeVisible();
  await expect(page.getByTestId('result').first()).toBeVisible({ timeout: 15_000 });
  // 続けて読み取る: 同じ内容は 4 秒以内に重ねて追加しない
  await page.waitForTimeout(1000);
  await expect(page.getByTestId('result')).toHaveCount(1);
  await page.getByRole('tab', { name: '作る', exact: true }).click();
  await page.getByRole('tab', { name: '読み取る' }).click();
  await expect(page.getByRole('button', { name: 'カメラで読み取る' })).toBeVisible();
});
