import type { BrowserContext, Page } from '@playwright/test';

/** 外部（localhost 以外）への通信を記録する */
export function watchExternal(ctx: BrowserContext | Page, list: string[]) {
  ctx.on('request', (r) => {
    const u = r.url();
    if (!u.startsWith('http://localhost') && !u.startsWith('data:') && !u.startsWith('blob:')) list.push(u);
  });
}

export const tab = (page: Page, name: string) => page.getByRole('tab', { name: new RegExp(name) }).click();

/** 今日を 2026-12-01（日本時間）に固定する（リマインドの日数が変わらないように） */
export const fixToday = (page: Page) => page.clock.setFixedTime(new Date('2026-12-01T10:00:00+09:00'));

/** 端末に保存データを入れてから開く（そのページの最初の読み込みのときだけ） */
export async function seed(page: Page, data: unknown) {
  await page.addInitScript((d) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('kuruma:v1:data', JSON.stringify(d));
  }, data);
}

export async function stored(page: Page) {
  await page.waitForTimeout(150);
  return page.evaluate(() => JSON.parse(localStorage.getItem('kuruma:v1:data') ?? 'null'));
}

/** 数の欄に入力（フォーカスして文字を入れ、外す） */
export async function fillNum(page: Page, testid: string, v: number | string) {
  const el = page.getByTestId(testid);
  await el.fill(String(v));
  await el.blur();
}

const F = (id: string, date: string, odo: number, liters: number, amount: number, full = true) => ({ id, date, odo, liters, amount, full, missed: false, memo: '' });

/** 画面の確認用: 給油の記録と予定が入った車 2 台 */
export const SAMPLE = {
  version: 1,
  carId: 'car1',
  theme: 'auto',
  forms: {},
  cars: [
    {
      id: 'car1',
      name: 'マイカー',
      power: 'gasoline',
      kind: 'futsu',
      cc: 1496,
      firstReg: '2021-06',
      weight: 1.18,
      maint: { shaken: '2026-12-28', tenken: '', hoken: '2027-04-10', tire: '2026-11-25', oilDate: '2026-07-15', oilOdo: 20500, oilKm: 5000, oilMonths: 6 },
      fills: [
        F('a1', '2026-06-20', 18200, 34.5, 5865),
        F('a2', '2026-07-08', 18690, 33.1, 5627),
        F('a3', '2026-07-29', 19210, 35.2, 6019),
        F('a4', '2026-08-18', 19650, 14.0, 2380, false),
        F('a5', '2026-08-30', 20020, 26.0, 4420),
        F('a6', '2026-09-19', 20560, 34.0, 5644),
        F('a7', '2026-10-10', 21120, 34.8, 5742),
        F('a8', '2026-10-31', 21700, 35.5, 5786),
        F('a9', '2026-11-22', 22240, 33.9, 5492),
      ],
    },
    { id: 'car2', name: '軽バン', power: 'gasoline', kind: 'keiKamotsu', cc: 660, firstReg: '2016-04', weight: 0.9, maint: {}, fills: [] },
  ],
};
