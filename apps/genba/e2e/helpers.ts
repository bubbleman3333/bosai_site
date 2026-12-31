import { expect, type BrowserContext, type Page } from '@playwright/test';
import type { Day } from '../src/sim/types.ts';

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
export const day = (page: Page) => page.evaluate(() => (window as unknown as { __genba: { day: () => Day } }).__genba.day());

/** ページから「1 日をじっくり」を開く */
export async function openLong(page: Page) {
  await page.getByTestId('play').click();
  await page.getByRole('button', { name: 'メニュー' }).click();
  await page.getByRole('button', { name: 'オフィスを歩いて、1 日をじっくり遊ぶ' }).click();
}

/** 本人と配属先を選んで出勤し、最初の場面まで進む */
export async function start(page: Page, person = '1 年目', project = '振込システムの保守', flat = true) {
  await openLong(page);
  await page.locator('.gb-card', { hasText: person }).first().click();
  await page.locator('.gb-card', { hasText: project }).click();
  await page.getByRole('checkbox', { name: /3D を使わずに/ }).setChecked(flat);
  await page.getByRole('button', { name: /^(はじめから)?出勤する$/ }).last().click();
  if (flat) await expect(page.locator('[data-scene="wake"]')).toBeVisible();
  else await page.waitForFunction(() => '__genba3d' in window);
}
/** 場面を、いちばん上の選択肢で進める（なければ何もしない） */
export async function passScenes(page: Page) {
  for (let i = 0; i < 12 && (await page.locator('.gb-scene').count()); i++) await page.locator('.gb-scene [data-i="0"]').click();
}
/** 狭い画面では、チャットと仕事を切りかえる */
export async function show(page: Page, what: 'チャット' | '仕事') {
  const b = page.locator('.gb-tabs button', { hasText: what });
  if (await b.isVisible()) await b.click();
}
/** 退勤の画面になるまで進める */
export async function toClose(page: Page) {
  for (let i = 0; i < 80; i++) {
    if (await page.locator('.gb-close').count()) return;
    if (await page.locator('.gb-scene').count()) await passScenes(page);
    else {
      const leave = page.getByRole('button', { name: '退勤する', exact: true });
      if (await leave.count()) await leave.click();
      else await page.getByRole('button', { name: '15 分待つ' }).click();
    }
  }
}
export async function fillSheet(page: Page) {
  const s = await page.evaluate(() => (window as unknown as { __genba: { sheet: () => { cStart: string; cEnd: string; hStart: string; hEnd: string } } }).__genba.sheet());
  const t = page.locator('.gb-sheet input[type=time]');
  for (const [i, v] of [s.cStart, s.cEnd, s.hStart, s.hEnd].entries()) await t.nth(i).fill(v);
  await page.locator('input[name=gb-report][value="0"]').check();
}
