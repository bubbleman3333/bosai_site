import { expect, type Download, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { PNG } from 'pngjs';

/**
 * テスト用の画像（人物の写真ではなく、図形で描いた人型）。背景は淡い水色、顔は肌色の楕円、体は紺色。
 */
export function makeFigurePng(w = 900, h = 1200, bg: [number, number, number] = [188, 210, 234]): Buffer {
  const png = new PNG({ width: w, height: h });
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      let c = bg;
      const dx = (x - w / 2) / (w * 0.17);
      const dy = (y - h * 0.42) / (h * 0.16);
      if (dx * dx + dy * dy <= 1) c = [232, 185, 154];
      else if (y > h * 0.68 && Math.abs(x - w / 2) < w * (0.12 + (y - h * 0.68) / h)) c = [43, 58, 85];
      else if (y > h * 0.55 && y <= h * 0.68 && Math.abs(x - w / 2) < w * 0.07) c = [232, 185, 154];
      png.data[i] = c[0];
      png.data[i + 1] = c[1];
      png.data[i + 2] = c[2];
      png.data[i + 3] = 255;
    }
  return PNG.sync.write(png);
}

export function pngInfo(buf: Buffer) {
  const png = PNG.sync.read(buf);
  const px = (x: number, y: number) => {
    const i = (y * png.width + x) * 4;
    return [png.data[i], png.data[i + 1], png.data[i + 2]];
  };
  return { width: png.width, height: png.height, px };
}

/** JPEG の幅と高さ（SOF マーカーから読む） */
export function jpegSize(buf: Buffer): { width: number; height: number } {
  expect(buf[0]).toBe(0xff);
  expect(buf[1]).toBe(0xd8);
  let i = 2;
  while (i < buf.length) {
    if (buf[i] !== 0xff) {
      i++;
      continue;
    }
    const m = buf[i + 1];
    const len = buf.readUInt16BE(i + 2);
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
    i += 2 + len;
  }
  throw new Error('SOF not found');
}

export async function downloadBytes(d: Download): Promise<Buffer> {
  return readFileSync((await d.path())!);
}

export async function clickDownload(page: Page, name: string | RegExp): Promise<{ bytes: Buffer; filename: string }> {
  const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name }).click()]);
  return { bytes: await downloadBytes(d), filename: d.suggestedFilename() };
}

/** 写真を読み込んで編集画面にする */
export async function loadFigure(page: Page, buf: Buffer = makeFigurePng()) {
  await page.getByTestId('file').setInputFiles({ name: 'figure.png', mimeType: 'image/png', buffer: buf });
  await expect(page.getByTestId('editor')).toBeVisible();
}

export async function openTab(page: Page, name: string) {
  await page.getByRole('tab', { name }).click();
  await expect(page.getByRole('tab', { name })).toHaveAttribute('aria-selected', 'true');
}

export async function pickSize(page: Page, name: string | RegExp) {
  await openTab(page, 'サイズ');
  await page.getByRole('radio', { name }).check();
}

/** 外部（localhost 以外）へのリクエストを記録する */
export function trackExternal(page: Page): string[] {
  const out: string[] = [];
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (!['localhost', '127.0.0.1'].includes(u.hostname) && !['data:', 'blob:'].includes(u.protocol)) out.push(r.url());
  });
  return out;
}
