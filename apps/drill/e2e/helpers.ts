import { expect, type BrowserContext, type Page } from '@playwright/test';

/** テストの「今日」: 2026 年 12 月 1 日（火）10:00（日本時間） */
export const NOW = new Date('2026-12-01T10:00:00+09:00');
export const MM = 96 / 25.4;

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
  await expect(page.getByRole('tablist', { name: 'プリントの種類' })).toBeVisible();
}

export async function topic(page: Page, name: string) {
  const t = page.getByRole('tab', { name, exact: true });
  await t.click();
  await expect(t).toHaveAttribute('aria-selected', 'true');
}

export async function setSeed(page: Page, seed: string) {
  const f = page.getByLabel('シード（同じシードなら同じ問題）');
  await f.fill(seed);
  await f.press('Enter');
  await f.blur();
  await expect(page.locator('.preview .sh-foot').first()).toContainText(`シード: ${seed}`);
}

/** 採点モードの問題（横の式）から答えを計算する（＋−×÷ の 2 項） */
export function solveExpr(text: string): string {
  const m = text.replace(/\s+/g, '').match(/^(\d+)([+−×÷])(\d+)=/);
  if (!m) throw new Error(`読めない式: ${text}`);
  const a = Number(m[1]), b = Number(m[3]);
  return String(m[2] === '+' ? a + b : m[2] === '−' ? a - b : m[2] === '×' ? a * b : a / b);
}

/** レベルを選ぶ（data-level で指定） */
export async function level(page: Page, id: string) {
  const b = page.locator(`.levels [data-level="${id}"]`).first();
  await b.click();
  await expect(b).toHaveAttribute('aria-checked', 'true');
}
