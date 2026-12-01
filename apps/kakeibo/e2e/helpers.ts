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

/** 端末に保存データを入れてから開く（そのページの最初の読み込みのときだけ） */
export async function seed(page: Page, data: unknown) {
  await page.addInitScript((d) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('kakeibo:v1:data', JSON.stringify(d));
  }, data);
}

/** 保存されたデータ（保存は描画のあとなので、少し待ってから読む） */
export async function stored(page: Page) {
  await page.waitForTimeout(150);
  return page.evaluate(() => JSON.parse(localStorage.getItem('kakeibo:v1:data') ?? 'null'));
}

type E = { date: string; amount: number; cat: string; kind?: 'expense' | 'income'; pay?: string; memo?: string; cardId?: string };
/** version 2 の保存データを作る */
export function data(o: { entries?: E[]; settings?: Record<string, unknown>; recurring?: unknown[]; cards?: unknown[]; days?: string[]; reviewed?: string; badges?: Record<string, string> } = {}) {
  return {
    version: 2,
    current: 'main',
    books: [
      {
        id: 'main',
        name: 'わたしの家計簿',
        entries: (o.entries ?? []).map((e, i) => ({ id: `s${i}`, kind: 'expense', pay: 'cash', memo: '', at: i + 1, ...e })),
        recurring: o.recurring ?? [],
        cards: o.cards ?? [],
        settings: { monthStart: 1, budget: 0, catBudget: {}, saving: 0, ...o.settings },
      },
    ],
    settings: { theme: 'auto' },
    habit: { days: o.days ?? [], badges: o.badges ?? {}, ...(o.reviewed ? { reviewed: o.reviewed } : {}) },
  };
}

/** 画面の確認用の、ひと月ぶんの記録 */
export const SAMPLE = data({
  entries: [
    { date: '2026-12-01', amount: 80000, cat: 'rent' },
    { date: '2026-12-02', amount: 6000, cat: 'phone' },
    { date: '2026-12-03', amount: 32000, cat: 'food', memo: 'スーパー' },
    { date: '2026-12-05', amount: 9000, cat: 'eatout' },
    { date: '2026-12-08', amount: 4500, cat: 'fun', pay: 'card', cardId: 'k1' },
    { date: '2026-12-10', amount: 250000, cat: 'salary', kind: 'income' },
    { date: '2026-11-03', amount: 28000, cat: 'food' },
    { date: '2026-11-25', amount: 6000, cat: 'eatout' },
  ],
  settings: { budget: 150000, catBudget: { food: 30000, eatout: 10000, fun: 5000 } },
  recurring: [{ id: 'r1', kind: 'expense', amount: 80000, cat: 'rent', pay: 'bank', memo: '家賃', every: 'monthly', day: 1, month: 1, start: '2026-12-01', done: '2026-12-11' }],
  cards: [{ id: 'k1', name: 'いつものカード', close: 31, pay: 27, lag: 1 }],
  days: ['2026-12-08', '2026-12-09', '2026-12-10'],
  badges: { first: '2026-12-01', streak3: '2026-12-10', budget: '2026-12-01', kept: '2026-12-01', recurring: '2026-12-01', saver20: '2026-12-01', review: '2026-12-01' },
});
