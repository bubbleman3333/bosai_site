import { expect, type BrowserContext, type Download, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

/** テストの「今日」: 2026 年 12 月 1 日（火）10:00（日本時間）。はじめての表は翌月（2027 年 1 月） */
export const NOW = new Date('2026-12-01T10:00:00+09:00');

/** 外部（localhost 以外）への通信を記録する */
export function watchExternal(ctx: BrowserContext | Page, list: string[]) {
  ctx.on('request', (r) => {
    const u = r.url();
    if (!u.startsWith('http://localhost') && !u.startsWith('data:') && !u.startsWith('blob:')) list.push(u);
  });
}

export async function open(page: Page, path = './') {
  await page.clock.setFixedTime(NOW);
  await page.goto(path);
  await expect(page.locator('#app')).toHaveAttribute('data-mounted', '');
  await expect(page.getByRole('tablist', { name: '機能' })).toBeVisible();
}

export async function tab(page: Page, name: string) {
  const t = page.getByRole('tab', { name, exact: true });
  await t.click();
  await expect(t).toHaveAttribute('aria-selected', 'true');
}

export const grid = (page: Page) => page.getByRole('grid');
/** r 行目（0 始まり）・d 日のセル */
export const cell = (page: Page, r: number, d: number) => page.locator(`#cell-${r}-${d - 1}`);

/** 自動作成して、結果のお知らせを待つ */
export async function generate(page: Page) {
  await tab(page, '自動作成');
  await page.getByRole('button', { name: 'シフトを自動作成' }).click();
  await expect(page.locator('.toast-msg')).toContainText('シフトを作りました', { timeout: 20_000 });
}

export async function downloadText(page: Page, click: () => Promise<void>): Promise<{ name: string; text: string; d: Download }> {
  const [d] = await Promise.all([page.waitForEvent('download'), click()]);
  const p = await d.path();
  return { name: d.suggestedFilename(), text: readFileSync(p!, 'utf8'), d };
}

/** セルをクリックして、表にフォーカスが入ったのを確かめる（このあとキーを押す） */
export async function pick(page: Page, r: number, d: number) {
  await cell(page, r, d).click();
  await expect(cell(page, r, d)).toHaveAttribute('aria-selected', 'true');
  await expect(grid(page)).toBeFocused();
}
