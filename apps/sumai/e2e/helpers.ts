import type { BrowserContext, Page } from '@playwright/test';

/** 外部（localhost 以外）への通信を記録する */
export function watchExternal(ctx: BrowserContext | Page, list: string[]) {
  ctx.on('request', (r) => {
    const u = r.url();
    if (!u.startsWith('http://localhost') && !u.startsWith('data:') && !u.startsWith('blob:')) list.push(u);
  });
}

export const tab = (page: Page, name: string) => page.getByRole('tab', { name: new RegExp(name) }).click();

/** 端末に保存データを入れてから開く（そのページの最初の読み込みのときだけ） */
export async function seed(page: Page, data: unknown) {
  await page.addInitScript((d) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('sumai:v1:data', JSON.stringify(d));
  }, data);
}

export async function stored(page: Page) {
  await page.waitForTimeout(150);
  return page.evaluate(() => JSON.parse(localStorage.getItem('sumai:v1:data') ?? 'null'));
}

/** 円の欄に入力（フォーカスして数字を入れる） */
export async function fillYen(page: Page, testid: string, v: number | string) {
  const el = page.getByTestId(testid);
  await el.fill(String(v));
  await el.blur();
}

const B = (o: Record<string, unknown>) => ({ shikiM10: 10, reikinM10: 10, chukai: 'max', chukaiYen: 0, mae: true, moveIn: '', hiwari: 'actual', hoshoPct: 50, hoshoYen: 0, hoshoRenew: 10000, kasai: 20000, kagi: 16500, shodoku: 0, other: 0, free: 0, koushinM10: 10, cycleY: 2, jimu: 0, memo: '', kanri: 0, ...o });

/** 画面の確認用: 保存した物件 3 件 */
export const SAMPLE = {
  version: 1,
  list: [
    B({ id: 'a', name: '駅前ハイツ 201', rent: 78000, kanri: 4000, moveIn: '2027-03-20' }),
    B({ id: 'b', name: 'グリーンコート 3F', rent: 72000, kanri: 3000, shikiM10: 20, reikinM10: 20, moveIn: '2027-03-20' }),
    B({ id: 'c', name: 'メゾン川沿い', rent: 75000, kanri: 5000, shikiM10: 0, reikinM10: 0, chukai: 'half', free: 1, moveIn: '2027-04-01' }),
  ],
  draft: B({ id: 'a', name: '駅前ハイツ 201', rent: 78000, kanri: 4000, moveIn: '2027-03-20' }),
  years: 4,
  theme: 'auto',
  forms: {},
};
