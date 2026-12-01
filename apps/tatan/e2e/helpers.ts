import { expect, type BrowserContext, type Page } from '@playwright/test';

/** テストの「今日」: 2026 年 12 月 1 日（火）10:00（日本時間） */
export const NOW = new Date('2026-12-01T10:00:00+09:00');

/** 外部（localhost 以外）への通信を記録する */
export function watchExternal(ctx: BrowserContext | Page, list: string[]) {
  ctx.on('request', (r) => {
    const u = r.url();
    if (!u.startsWith('http://localhost') && !u.startsWith('data:') && !u.startsWith('blob:')) list.push(u);
  });
}

/** 時計を差し替えてから開く（時間は runFor で進める） */
export async function open(page: Page, path = './') {
  await page.clock.install({ time: NOW });
  await page.goto(path);
  await expect(page.locator('#app')).toHaveAttribute('data-mounted', '');
  await expect(page.getByRole('tablist', { name: '練習の種類' })).toBeVisible();
}

export async function tab(page: Page, name: string) {
  const t = page.getByRole('tab', { name, exact: true });
  await t.click();
  await expect(t).toHaveAttribute('aria-selected', 'true');
}

export const box = (page: Page) => page.getByTestId('type-box');

/** いまの行の残りを、ガイドどおりに打つ。打ち終えて画面が次へ進むまで待つ */
export async function typeLine(page: Page): Promise<string> {
  const rest = (await box(page).getAttribute('data-rest')) ?? '';
  const linesText = async () => ((await page.getByTestId('lines').count()) ? page.getByTestId('lines').textContent() : null);
  const lines = await linesText();
  await page.keyboard.type(rest);
  await expect
    .poll(async () => {
      if (await page.locator('.result').count()) return true;
      if (!(await box(page).count())) return false;
      const r = await box(page).getAttribute('data-rest');
      const l = await linesText();
      return r !== rest || (lines !== null && l !== lines);
    })
    .toBe(true);
  return rest;
}
