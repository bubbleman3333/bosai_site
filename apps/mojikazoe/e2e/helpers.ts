import { expect, type Page } from '@playwright/test';

export const editor = (page: Page) => page.locator('#editor');

/** 入力欄に文章を入れる（fill は input イベントを 1 回だけ出す） */
export async function type(page: Page, text: string) {
  await editor(page).fill(text);
}

export async function openTab(page: Page, name: string) {
  await page.getByRole('tab', { name: new RegExp(`^${name}`) }).click();
  await expect(page.getByRole('tab', { name: new RegExp(`^${name}`) })).toHaveAttribute('aria-selected', 'true');
}

/** 「数える」タブの表の値 */
export async function statValue(page: Page, label: string): Promise<string> {
  const row = page.locator('.stat-row').filter({ has: page.locator('dt', { hasText: label }) }).first();
  return (await row.locator('dd').textContent())?.trim() ?? '';
}
