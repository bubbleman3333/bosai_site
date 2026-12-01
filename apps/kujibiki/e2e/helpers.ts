import { expect, type BrowserContext, type Page } from '@playwright/test';

/** テストの「今日」: 2026 年 12 月 1 日（火）10:00（日本時間） */
export const NOW = new Date('2026-12-01T10:00:00+09:00');

export const ROSTER = ['佐藤,女,○', '鈴木,男,', '高橋,女,', '田中,男,○', '伊藤,女,○', '渡辺,男,', '山本,女,', '中村,男,○'].join('\n');
export const NAMES = ['佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '山本', '中村'];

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
  await expect(page.getByRole('tablist', { name: 'くじの種類' })).toBeVisible();
}

export async function tool(page: Page, name: string) {
  const t = page.getByRole('tab', { name, exact: true });
  await t.click();
  await expect(t).toHaveAttribute('aria-selected', 'true');
}

export async function fillRoster(page: Page, text = ROSTER) {
  await page.getByLabel('名簿（1 行に 1 人）').fill(text);
}

/** 結果エリアの見出しをクリックしてから Space（入力欄・ボタンにフォーカスがあると効かないため） */
export async function pressSpace(page: Page) {
  await page.locator('.stage .card-h').click();
  await page.keyboard.press(' ');
}
