import type { BrowserContext, Page } from '@playwright/test';

/** 外部（localhost 以外）への通信を記録する */
export function watchExternal(ctx: BrowserContext | Page, list: string[]) {
  ctx.on('request', (r) => {
    const u = r.url();
    if (!u.startsWith('http://localhost') && !u.startsWith('data:') && !u.startsWith('blob:')) list.push(u);
  });
}

export const tab = (page: Page, name: string) => page.getByRole('tab', { name: new RegExp(name) }).click();

/** テストの基準日時（2026/12/11 10:00 日本時間） */
export const NOW = new Date('2026-12-11T10:00:00+09:00');

/** 保存されたデータ（保存は描画のあとなので、少し待ってから読む） */
export async function stored(page: Page) {
  await page.waitForTimeout(150);
  return page.evaluate(() => JSON.parse(localStorage.getItem('mochimono:v1') ?? 'null'));
}

/** 項目の行 */
export const row = (page: Page, name: string) => page.locator(`li.item[data-item="${name}"]`);
/** 項目をチェック（行のラベルを押す） */
export const tick = (page: Page, name: string) => row(page, name).locator('.item-main').click();

/** テンプレートを選んでリストを作る */
export async function make(page: Page, tpl: string) {
  await page.getByTestId('tpl-grid').locator(`[data-tpl="${tpl}"]`).click();
  await page.getByTestId('create').click();
}
