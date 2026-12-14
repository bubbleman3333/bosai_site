import { expect, type BrowserContext, type Page } from '@playwright/test';

/** 外部（localhost 以外）への通信を記録する */
export function watchExternal(ctx: BrowserContext | Page, list: string[]) {
  ctx.on('request', (r) => {
    const u = r.url();
    if (!u.startsWith('http://localhost') && !u.startsWith('data:') && !u.startsWith('blob:')) list.push(u);
  });
}

export async function open(page: Page, path = './') {
  await page.goto(path);
  await expect(page.locator('#app')).toHaveAttribute('data-mounted', '');
  await expect(page.getByRole('tablist', { name: 'ゲームの説明' })).toBeVisible();
}

export async function tab(page: Page, name: string) {
  const t = page.getByRole('tab', { name, exact: true });
  await t.click();
  await expect(t).toHaveAttribute('aria-selected', 'true');
}

export type GameState = { scene: string; menu: string; phase: string; wave: number; score: number; hp: number; alive: number; shots: number; kills: number; audio: string; quality: string; touch: boolean };

/** ゲームの状態（自動テストのときだけ出る窓口から読む） */
export const state = (page: Page) => page.evaluate(() => (window as unknown as { __nerau: { state: () => GameState } }).__nerau.state());

/** 「プレイする」を押して、タイトルメニューが出るまで待つ */
export async function play(page: Page) {
  await page.getByRole('button', { name: 'プレイする' }).click();
  await expect(page.getByRole('dialog', { name: 'タイトルメニュー' })).toBeVisible({ timeout: 60_000 });
}

/** 「出撃する」を押して、ウェーブ 1 の戦いが始まるまで待つ */
export async function start(page: Page) {
  await page.getByRole('button', { name: '出撃する' }).click();
  await page.waitForFunction(() => (window as unknown as { __nerau: { state: () => { phase: string } } }).__nerau.state().phase === 'fight', null, { timeout: 90_000 });
}
