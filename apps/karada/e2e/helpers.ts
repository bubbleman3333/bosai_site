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

/** 時刻を固定してから開く */
export async function open(page: Page, path = './') {
  await page.clock.setFixedTime(NOW);
  await page.goto(path);
  await expect(page.locator('#app')).toHaveAttribute('data-mounted', '');
  await expect(page.getByRole('tablist', { name: '計算の種類' })).toBeVisible();
}

export async function tab(page: Page, name: string) {
  const t = page.getByRole('tab', { name: new RegExp(`^${name}`) });
  await t.click();
  await expect(t).toHaveAttribute('aria-selected', 'true');
}

/** 基本情報を入れる（いま開いているタブの欄に） */
export async function fillProfile(page: Page, prefix: string, v: { sex?: '男性' | '女性'; age?: string; height?: string; weight?: string }) {
  if (v.sex) await page.getByRole('radio', { name: v.sex, exact: true }).check();
  if (v.age) await page.getByTestId(`${prefix}-age`).fill(v.age);
  if (v.height) await page.getByTestId(`${prefix}-height`).fill(v.height);
  if (v.weight) await page.getByTestId(`${prefix}-weight`).fill(v.weight);
}
