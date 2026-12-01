import type { BrowserContext, Page } from '@playwright/test';

/** 外部（localhost 以外）への通信を記録する */
export function watchExternal(ctx: BrowserContext | Page, list: string[]) {
  ctx.on('request', (r) => {
    const u = r.url();
    if (!u.startsWith('http://localhost') && !u.startsWith('data:') && !u.startsWith('blob:')) list.push(u);
  });
}

export const tab = (page: Page, name: string) => page.getByRole('tab', { name: new RegExp(name) }).click();

/** テストの基準日時（2026/12/11 10:00 日本時間） */
export const NOW = new Date('2026-12-11T10:00:00+09:00');
export const KEY = 'petto:v1:data';

/** 端末に保存データを入れてから開く（そのページの最初の読み込みのときだけ） */
export async function seed(page: Page, data: unknown) {
  await page.addInitScript(
    ([k, d]) => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem(k as string, JSON.stringify(d));
    },
    [KEY, data] as const,
  );
}

export async function stored(page: Page) {
  await page.waitForTimeout(150);
  return page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), KEY);
}

const dogChecks = [
  { id: 'food-am', label: 'ごはん（朝）' },
  { id: 'food-pm', label: 'ごはん（夜）' },
  { id: 'walk', label: '散歩' },
  { id: 'toilet', label: 'トイレ' },
  { id: 'water', label: 'お水' },
];
const all = dogChecks.map((c) => c.id);

/** 画面の確認用のデータ（犬 1・猫 1） */
export const SAMPLE = {
  version: 1,
  current: 'p1',
  pets: [
    { id: 'p1', name: 'こむぎ', species: 'dog', size: 'small', birthday: '2023-09-02', sex: 'female', neutered: true, breed: 'トイプードル', color: 'アプリコット', checks: dogChecks, notes: { feature: '右の前足の先が白い', collar: '赤い首輪（鈴つき）' }, food: { kcal100: 350, times: 2, factorId: 'dogNeutered' }, createdAt: 1 },
    { id: 'p2', name: 'たま', species: 'cat', size: 'small', birthday: '2016-04-10', sex: 'male', neutered: true, breed: '雑種', color: '茶白', checks: [{ id: 'food-am', label: 'ごはん（朝）' }, { id: 'toilet', label: 'トイレそうじ' }], createdAt: 2 },
  ],
  weights: [
    { id: 'w1', petId: 'p1', date: '2026-06-05', kg: 3.6 },
    { id: 'w2', petId: 'p1', date: '2026-08-01', kg: 3.7 },
    { id: 'w3', petId: 'p1', date: '2026-09-10', kg: 3.8 },
    { id: 'w4', petId: 'p1', date: '2026-10-12', kg: 3.8 },
    { id: 'w5', petId: 'p1', date: '2026-11-10', kg: 3.9 },
    { id: 'w6', petId: 'p1', date: '2026-12-08', kg: 4.0 },
    { id: 'w7', petId: 'p2', date: '2026-12-01', kg: 4.6 },
  ],
  checks: { p1: { '2026-12-08': all, '2026-12-09': all, '2026-12-10': all, '2026-12-11': ['food-am', 'walk'] } },
  care: [
    { id: 'c1', petId: 'p1', kind: 'vaccine', title: '混合ワクチン', last: '2025-12-20', every: { n: 1, unit: 'year' }, next: '', history: ['2025-12-20'] },
    { id: 'c2', petId: 'p1', kind: 'filaria', title: 'フィラリア予防', last: '2026-11-15', every: { n: 1, unit: 'month' }, next: '', season: { from: 5, to: 12 }, history: [] },
    { id: 'c3', petId: 'p1', kind: 'rabies', title: '狂犬病の予防注射', last: '2026-04-20', every: { n: 1, unit: 'year' }, next: '', history: [] },
    { id: 'c4', petId: 'p1', kind: 'flea', title: 'ノミ・マダニ予防', last: '2026-11-01', every: { n: 1, unit: 'month' }, next: '', history: [] },
  ],
  costs: [
    { id: 'k1', petId: 'p1', date: '2026-12-02', amount: 4200, cat: 'food' },
    { id: 'k2', petId: 'p1', date: '2026-12-05', amount: 6600, cat: 'trim' },
    { id: 'k3', petId: 'p1', date: '2026-11-15', amount: 1500, cat: 'prevent' },
    { id: 'k4', petId: 'p1', date: '2026-10-20', amount: 8800, cat: 'medical' },
    { id: 'k5', petId: 'p2', date: '2026-12-03', amount: 2500, cat: 'toilet' },
  ],
  settings: { theme: 'auto' },
};
