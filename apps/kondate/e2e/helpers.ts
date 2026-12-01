import { expect, type BrowserContext, type Page } from '@playwright/test';

/** 外部（localhost 以外）への通信を記録する */
export function watchExternal(ctx: BrowserContext | Page, list: string[]) {
  ctx.on('request', (r) => {
    const u = r.url();
    if (!u.startsWith('http://localhost') && !u.startsWith('data:') && !u.startsWith('blob:')) list.push(u);
  });
}

export const tab = (page: Page, name: string) => page.getByRole('tab', { name: new RegExp(name) }).click();

/** テストの基準日時（2026/12/07 月曜 10:00 日本時間） */
export const NOW = new Date('2026-12-07T10:00:00+09:00');

/** 保存されたデータ（保存は描画のあとなので、少し待ってから読む） */
export async function stored(page: Page) {
  await page.waitForTimeout(150);
  return page.evaluate(() => JSON.parse(localStorage.getItem('kondate:v1') ?? 'null'));
}

/** 献立番号を指定して献立を作る */
export async function makeWeek(page: Page, seed: number) {
  await tab(page, '献立');
  const box = page.locator('details.opts-box');
  if (!(await box.evaluate((d) => (d as HTMLDetailsElement).open))) await box.locator('summary').click();
  await page.getByTestId('opt-seed').fill(String(seed));
  await page.getByRole('button', { name: 'この番号で作る' }).click();
  await page.getByTestId('week').waitFor();
  // 描画が終わるのを待つ（条件の見出しに献立番号が出る）
  await expect(page.locator('details.opts-box summary')).toContainText(`献立番号 ${seed}・`);
}

export const dishTitles = (page: Page) => page.locator('[data-testid="week"] .dish-title').allTextContents();
