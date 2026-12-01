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
  await expect(page.getByRole('tablist', { name: '機能' })).toBeVisible();
}

export async function tab(page: Page, name: string) {
  const t = page.getByRole('tab', { name: new RegExp(`^${name}`) });
  await t.click();
  await expect(t).toHaveAttribute('aria-selected', 'true');
}

/** ラジオ（ボタン風）を選ぶ */
export async function pick(page: Page, group: string, label: string) {
  await page.getByRole('group', { name: group, exact: true }).getByRole('radio', { name: label, exact: true }).check();
}

/** メールの差し込み欄を埋める */
export async function fillSlots(page: Page, v: Record<string, string>) {
  for (const [k, x] of Object.entries(v)) await page.getByTestId(`slot-${k}`).fill(x);
}
