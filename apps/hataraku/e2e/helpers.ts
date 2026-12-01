import type { BrowserContext, Page } from '@playwright/test';

/** 外部（localhost 以外）への通信を記録する */
export function watchExternal(ctx: BrowserContext | Page, list: string[]) {
  ctx.on('request', (r) => {
    const u = r.url();
    if (!u.startsWith('http://localhost') && !u.startsWith('data:') && !u.startsWith('blob:')) list.push(u);
  });
}

export const tab = (page: Page, name: string) => page.getByRole('tab', { name: new RegExp(name) }).click();

/** 今日を 2026-12-15 10:00（日本時間）に固定する */
export const fixToday = (page: Page, iso = '2026-12-15T10:00:00+09:00') => page.clock.setFixedTime(new Date(iso));

/** 端末に保存データを入れてから開く（そのページの最初の読み込みのときだけ） */
export async function seed(page: Page, data: unknown) {
  await page.addInitScript((d) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('hataraku:v1:data', JSON.stringify(d));
  }, data);
}

export async function stored(page: Page) {
  await page.waitForTimeout(150);
  return page.evaluate(() => JSON.parse(localStorage.getItem('hataraku:v1:data') ?? 'null'));
}

/** 数の欄に入力（フォーカスして文字を入れ、外す） */
export async function fillNum(page: Page, testid: string, v: number | string) {
  const el = page.getByTestId(testid);
  await el.fill(String(v));
  await el.blur();
}

const D = (start: string, end: string, brk = '60', kind = 'auto', memo = '') => ({ start, end, brk, kind, memo });

/** 画面の確認用: 2026 年 12 月のタイムカードと有給の記録 */
export const SAMPLE = {
  version: 1,
  theme: 'auto',
  month: '2026-12',
  rules: { shotei: 480, weekStart: 0, legalDow: 0, offDows: [6] },
  rounding: { mode: 'none', unit: 15 },
  days: {
    '2026-12-01': D('9:00', '19:30'),
    '2026-12-02': D('9:00', '18:00'),
    '2026-12-03': D('8:55', '21:10'),
    '2026-12-04': D('9:00', '18:30'),
    '2026-12-05': D('10:00', '15:00', '0'),
    '2026-12-07': D('9:00', '20:00'),
    '2026-12-08': D('9:00', '18:00'),
    '2026-12-09': D('13:00', '23:30', '60', 'auto', '夜の立ち会い'),
    '2026-12-10': D('9:00', '18:00'),
    '2026-12-11': D('9:00', '19:00'),
    '2026-12-13': D('9:00', '17:00', '60', 'auto', '休日出勤'),
    '2026-12-14': D('9:00', '18:45'),
  },
  wage: { type: 'monthly', salary: 300000, excluded: 20000, avgHours: 0, annualHolidays: 125, dailyHours: 8, hourly: 1200, daily: 9600 },
  rates: { ot: 25, ot60: 50, night: 25, hol: 35, inOT: 100 },
  leave: {
    hire: '2023-04-01',
    weekDays: 5,
    weekHours: 40,
    yearDays: 0,
    dailyHours: 8,
    priorUsed: 0,
    records: [
      { id: 'l1', date: '2025-11-04', unit: 'day', hours: 0, memo: '' },
      { id: 'l2', date: '2026-01-05', unit: 'day', hours: 0, memo: '' },
      { id: 'l3', date: '2026-05-01', unit: 'half', hours: 0, memo: '通院' },
      { id: 'l4', date: '2026-10-20', unit: 'day', hours: 0, memo: '' },
      { id: 'l5', date: '2026-12-28', unit: 'day', hours: 0, memo: '年末' },
    ],
  },
  checklist: { days: true, hours: true },
  forms: {},
};
