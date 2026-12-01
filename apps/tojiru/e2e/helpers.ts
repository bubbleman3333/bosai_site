import { expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { readZip } from '../src/lib/zip.ts';

export const FX = (name: string) => resolve(import.meta.dirname, 'fixtures', name);

/** ファイルを読み込んで、ページが並ぶまで待つ */
export async function upload(page: Page, names: string[], expectPages?: number) {
  await page.locator('#file-input').setInputFiles(names.map(FX));
  if (expectPages !== undefined) await expect(page.getByTestId('page')).toHaveCount(expectPages, { timeout: 20_000 });
  await expect(page.getByTestId('progress')).toHaveCount(0, { timeout: 20_000 });
}

export async function openTab(page: Page, name: string) {
  await page.getByRole('tab', { name, exact: true }).click();
  await expect(page.getByRole('tab', { name, exact: true })).toHaveAttribute('aria-selected', 'true');
}

/**
 * この環境のヘッドレス Chromium は、日本語を含むダウンロード名を「download」にしてしまう（ASCII の名前はそのまま）。
 * アプリが付けた名前（<a download>）を確かめるため、click される <a> の download 属性を記録しておく。
 */
export async function recordDownloads(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __dl: string[] };
    w.__dl = [];
    const orig = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function (this: HTMLAnchorElement) {
      if (this.download) w.__dl.push(this.download);
      return orig.call(this);
    };
  });
}

/** ボタンを押してダウンロードされたファイル（name はアプリが付けた名前） */
export async function grab(page: Page, click: () => Promise<unknown>): Promise<{ name: string; bytes: Uint8Array }> {
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 30_000 }), click()]);
  const bytes = new Uint8Array(readFileSync((await dl.path())!));
  const names = await page.evaluate(() => (window as unknown as { __dl?: string[] }).__dl ?? []);
  const name = names.at(-1) ?? dl.suggestedFilename();
  // ASCII の名前なら、ブラウザが付けた名前とも一致する
  if (/^[\x20-\x7e]+$/.test(name)) expect(dl.suggestedFilename()).toBe(name);
  return { name, bytes };
}

export const savePdf = (page: Page) => grab(page, () => page.getByTestId('save-pdf').click());

export const unzip = (bytes: Uint8Array) => readZip(bytes);

/** n 番目（0 始まり）のページを選ぶ（チェックボックス） */
export const pick = (page: Page, i: number) => page.getByTestId('page').nth(i).locator('input.sel').click();

/** ページ一覧の並び（data-src の番号ではなく、元のページ番号 1 始まり） */
export const order = (page: Page) => page.getByTestId('page').evaluateAll((els) => els.map((e) => Number(e.getAttribute('data-index')) + 1));

/** PNG の幅・高さ */
export function pngSize(b: Uint8Array): [number, number] {
  const dv = new DataView(b.buffer, b.byteOffset);
  return [dv.getUint32(16), dv.getUint32(20)];
}

/** JPEG の幅・高さ（SOF） */
export function jpegSize(b: Uint8Array): [number, number] {
  let p = 2;
  while (p < b.length) {
    const m = b[p + 1];
    const len = (b[p + 2] << 8) | b[p + 3];
    if (m >= 0xc0 && m <= 0xc3) return [(b[p + 7] << 8) | b[p + 8], (b[p + 5] << 8) | b[p + 6]];
    p += 2 + len;
  }
  return [0, 0];
}
