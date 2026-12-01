import type { BrowserContext, Page } from '@playwright/test';

/** 外部（localhost 以外）への通信を記録する */
export function watchExternal(ctx: BrowserContext | Page, list: string[]) {
  ctx.on('request', (r) => {
    const u = r.url();
    if (!u.startsWith('http://localhost') && !u.startsWith('data:') && !u.startsWith('blob:')) list.push(u);
  });
}

export const input = (page: Page) => page.getByTestId('input');
export const output = (page: Page) => page.getByTestId('output');
export const tab = (page: Page, name: string) => page.getByRole('tab', { name, exact: true }).click();
export const chip = (page: Page, op: string) => page.locator(`#ops-panel [data-op="${op}"]`).click();

/** 種類のタブを開いて変換を選ぶ */
export async function pick(page: Page, cat: string, op: string) {
  await tab(page, cat);
  await chip(page, op);
}

/** 「レシピを保存・共有」の欄を開く（閉じていれば） */
export async function openRecipes(page: Page) {
  const d = page.locator('details.recipes');
  if (!(await d.evaluate((el) => (el as HTMLDetailsElement).open))) await d.locator('summary').click();
}
