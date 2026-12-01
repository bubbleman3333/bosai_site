import { expect, type Page } from '@playwright/test';

/** 入力欄（ラベル完全一致） */
export const field = (page: Page, label: string) => page.getByLabel(label, { exact: true });

/** 入力欄に値を入れる（fill は input イベントを 1 回出す） */
export async function fill(page: Page, label: string, value: string) {
  await field(page, label).fill(value);
}

export const big = (page: Page) => page.getByTestId('result-big');

export async function openTool(page: Page, name: string) {
  const tab = page.getByRole('tab', { name: new RegExp(`^\\d?\\s*${name}`) });
  await tab.click();
  await expect(tab).toHaveAttribute('aria-selected', 'true');
}

/** セグメント（ラジオ）を選ぶ */
export async function choose(page: Page, label: string) {
  await page.locator('.seg-opt', { hasText: new RegExp(`^${label.replace(/[()（）]/g, '.')}$`) }).first().click();
}

/** 結果の明細の値 */
export async function lineValue(page: Page, label: string): Promise<string> {
  const row = page.locator('.result .line').filter({ has: page.locator('dt', { hasText: label }) }).first();
  return ((await row.locator('dd').textContent()) ?? '').replace('（コピー）', '').trim();
}
