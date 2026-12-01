import { expect, type BrowserContext, type Page } from '@playwright/test';

/** テストの「今日」: 2026 年 12 月 1 日（火）10:00（日本時間） */
export const NOW = new Date('2026-12-01T10:00:00+09:00');
/** 1 mm の CSS ピクセル */
export const MM = 96 / 25.4;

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
  await expect(page.getByRole('tablist', { name: '設定' })).toBeVisible();
}

export async function tab(page: Page, name: string) {
  const t = page.getByRole('tab', { name: new RegExp(`^${name}`) });
  await t.click();
  await expect(t).toHaveAttribute('aria-selected', 'true');
}

/** ボタン風のラジオを選ぶ */
export async function pick(page: Page, group: string, label: string) {
  await page.getByRole('group', { name: group, exact: true }).getByText(label, { exact: true }).click();
}

/** 印刷のときのシート（#print-root の中） */
export async function printSheets(page: Page) {
  await page.emulateMedia({ media: 'print' });
  const sheets = page.locator('#print-root .sheet');
  return sheets;
}

export async function expectSize(page: Page, wMm: number, hMm: number) {
  const box = await page.locator('#print-root .sheet').first().boundingBox();
  expect(box).not.toBeNull();
  expect(Math.abs(box!.width - wMm * MM)).toBeLessThan(1.5);
  expect(Math.abs(box!.height - hMm * MM)).toBeLessThan(1.5);
  const css = await page.locator('#koyomi-page').textContent();
  expect(css).toContain(`size:${wMm}mm ${hMm}mm`);
}

export async function layout(page: Page, label: string) {
  await page.getByTestId('layouts').getByText(label, { exact: true }).click();
}

/** 予定を 1 件追加する */
export async function addEvent(page: Page, o: { title: string; kind: string; date?: string; weekdays?: string[]; nths?: string[]; nthDay?: string; skipHolidays?: boolean }) {
  await page.getByTestId('ev-title').fill(o.title);
  await page.getByTestId('ev-kind').selectOption(o.kind);
  if (o.date) await page.getByTestId('ev-date').fill(o.date);
  if (o.weekdays) {
    const g = page.getByTestId('ev-weekdays');
    // 既定で月曜が選ばれているので外してから
    if (!o.weekdays.includes('月')) await g.getByText('月', { exact: true }).click();
    for (const w of o.weekdays) if (w !== '月') await g.getByText(w, { exact: true }).click();
  }
  if (o.nths) {
    const g = page.getByTestId('ev-nths');
    if (!o.nths.includes('第2')) await g.getByText('第2', { exact: true }).click();
    for (const n of o.nths) if (n !== '第2') await g.getByText(n, { exact: true }).click();
  }
  if (o.nthDay) await page.getByTestId('ev-nthday').getByText(o.nthDay, { exact: true }).click();
  if (o.skipHolidays) await page.getByText('祝日・休日には入れない').click();
  await page.getByTestId('ev-add').click();
}
