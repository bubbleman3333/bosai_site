import { expect, type Page } from '@playwright/test';

/** テストの「今日」: 2026 年 12 月 1 日（火）10:00（日本時間） */
export const NOW = new Date('2026-12-01T10:00:00+09:00');

export async function open(page: Page, path = './') {
  await page.clock.setFixedTime(NOW);
  await page.goto(path);
  await expect(page.locator('#tool')).toBeVisible();
}

export const big = (page: Page) => page.getByTestId('result-big').first();

export async function tab(page: Page, label: string) {
  await page.getByRole('tab', { name: label }).click();
  await expect(page.getByRole('tab', { name: label })).toHaveAttribute('aria-selected', 'true');
}

/** 日付欄に入力（文字で） */
export async function setDate(page: Page, label: string | RegExp, text: string) {
  const input = page.getByRole('textbox', { name: label, exact: typeof label === 'string' });
  await input.fill(text);
  await input.blur();
}

export function fact(page: Page, label: string) {
  return page.locator('.fact').filter({ has: page.locator('dt', { hasText: label }) }).first().locator('dd');
}

/** テキスト欄（ラベル名で。− ＋ ボタンなどと区別する） */
export const box = (page: Page, name: string) => page.getByRole('textbox', { name, exact: true });

/** 切り替え（ラジオ） */
export async function pick(page: Page, name: string) {
  await page.getByRole('radio', { name, exact: true }).check();
}

/** スイッチ（ラベルの先頭で探す） */
export async function toggle(page: Page, name: string) {
  await page.getByRole('switch', { name: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`) }).click();
}
