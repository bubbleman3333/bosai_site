import { readFileSync } from 'node:fs';
import type { BrowserContext, Locator, Page } from '@playwright/test';

/** 外部（localhost 以外）への通信を記録する */
export function watchExternal(ctx: BrowserContext | Page, list: string[]) {
  ctx.on('request', (r) => {
    const u = r.url();
    if (!u.startsWith('http://localhost') && !u.startsWith('data:') && !u.startsWith('blob:')) list.push(u);
  });
}

/** ファイルを開く（実際のファイル入力に渡す） */
export async function openFiles(page: Page, files: { name: string; buffer: Buffer; mimeType?: string }[]) {
  await page.getByTestId('file').setInputFiles(files.map((f) => ({ mimeType: f.mimeType ?? 'application/octet-stream', ...f })));
}

/** ボタンを押して保存されたファイルの中身を返す */
export async function download(page: Page, button: Locator): Promise<{ name: string; bytes: Buffer }> {
  const [d] = await Promise.all([page.waitForEvent('download'), button.click()]);
  return { name: d.suggestedFilename(), bytes: readFileSync((await d.path())!) };
}

export const tab = (page: Page, name: string) => page.getByRole('tab', { name, exact: true }).click();
export const grid = (page: Page) => page.getByTestId('grid');
/** プレビューの見出し（列名）の並び */
export const headers = (page: Page) => grid(page).locator('thead .col-name').allTextContents();
/** プレビューの n 行目（1 から）のセル */
export const rowCells = (page: Page, n: number) => grid(page).locator(`tbody tr[aria-rowindex="${n + 1}"] td`).allTextContents();
export const size = (page: Page) => page.getByTestId('size');
