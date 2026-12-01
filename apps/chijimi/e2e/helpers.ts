import { expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export const FX = (name: string) => resolve(import.meta.dirname, 'fixtures', name);

/** 画像を読み込んで、すべての処理が終わるまで待つ */
export async function upload(page: Page, ...names: string[]) {
  await page.locator('#file-input').setInputFiles(names.map(FX));
  await waitDone(page, names.length);
}

export async function waitDone(page: Page, count?: number) {
  if (count !== undefined) await expect(page.getByTestId('item')).toHaveCount(count);
  await expect(page.getByTestId('summary')).not.toContainText('処理中', { timeout: 30_000 });
  await expect(page.getByTestId('out-size')).not.toHaveText('…');
}

export async function openTab(page: Page, name: string) {
  await page.getByRole('tab', { name }).click();
  await expect(page.getByRole('tab', { name })).toHaveAttribute('aria-selected', 'true');
}

/** 「この画像を保存」でダウンロードしたファイルのバイト列 */
export async function saveSelected(page: Page): Promise<{ name: string; bytes: Uint8Array }> {
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('save-one').click()]);
  return { name: dl.suggestedFilename(), bytes: new Uint8Array(readFileSync((await dl.path())!)) };
}

/** 変換後の画像の、ある位置の色（0〜1 の割合で指定） */
export async function pixelAt(page: Page, fx: number, fy: number): Promise<[number, number, number, number]> {
  const url = await page.getByTestId('save-one').getAttribute('href');
  return page.evaluate(
    async ({ url, fx, fy }) => {
      const bm = await createImageBitmap(await (await fetch(url!)).blob());
      const c = new OffscreenCanvas(bm.width, bm.height);
      const ctx = c.getContext('2d')!;
      ctx.drawImage(bm, 0, 0);
      const d = ctx.getImageData(Math.min(bm.width - 1, Math.floor(bm.width * fx)), Math.min(bm.height - 1, Math.floor(bm.height * fy)), 1, 1).data;
      return [d[0], d[1], d[2], d[3]] as [number, number, number, number];
    },
    { url, fx, fy },
  );
}

/** 選んでいる画像の「サイズ → 出力」の出力側（例: '800×533'） */
export const outDims = (page: Page) => page.getByTestId('out-dims');

export const isRed = (p: number[]) => p[0] > 180 && p[1] < 90 && p[2] < 90;
