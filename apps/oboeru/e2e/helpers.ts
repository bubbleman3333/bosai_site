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
export const TODAY = '2026-12-11';

export const KEY = 'oboeru:v1:data';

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

/** 保存されたデータ（保存は描画のあとなので、少し待ってから読む） */
export async function stored(page: Page) {
  await page.waitForTimeout(150);
  return page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), KEY);
}

type C = { front: string; back?: string; note?: string; due?: string; interval?: number; reps?: number; lapses?: number; ease?: number; last?: string; seen?: number; ok?: number; deck?: string };
const srs = (c: C) =>
  c.last || c.due ? { due: c.due ?? TODAY, interval: c.interval ?? 1, ease: c.ease ?? 2.5, reps: c.reps ?? 1, lapses: c.lapses ?? 0, last: c.last ?? '2026-12-10' } : { due: '', interval: 0, ease: 2.5, reps: 0, lapses: 0, last: '' };

/** 保存データを作る */
export function data(o: { decks?: { id: string; name: string }[]; cards?: C[]; log?: Record<string, { n: number; ok: number; fresh: number }>; settings?: Record<string, unknown> } = {}) {
  const decks = o.decks ?? [{ id: 'd1', name: '英単語' }];
  return {
    version: 1,
    decks: decks.map((d, i) => ({ ...d, created: i })),
    cards: (o.cards ?? []).map((c, i) => ({ id: `c${i}`, deck: c.deck ?? decks[0].id, front: c.front, back: c.back ?? '', note: c.note ?? '', tags: [], created: i, srs: srs(c), seen: c.seen ?? 0, ok: c.ok ?? 0 })),
    log: o.log ?? {},
    settings: { theme: 'auto', newPerDay: 20, reviewPerDay: 200, goal: 30, autoSpeak: false, rate: 1, strict: 'normal', ...o.settings },
    best: 0,
  };
}

/** 画面の確認用: 復習・新規・苦手・記録がそろったデータ */
export const SAMPLE = data({
  decks: [
    { id: 'd1', name: '英単語 第1章' },
    { id: 'd2', name: '理科の用語' },
  ],
  cards: [
    { front: 'apple', back: 'りんご', note: 'I eat an apple.', due: '2026-12-10', interval: 3, reps: 2, seen: 3, ok: 3 },
    { front: 'library', back: '図書館', due: TODAY, interval: 6, reps: 3, lapses: 2, ease: 2.1, seen: 6, ok: 3 },
    { front: 'remember', back: '覚えている；思い出す', due: '2026-12-13', interval: 8, reps: 3, seen: 4, ok: 4 },
    { front: 'borrow', back: '借りる', due: '2026-12-18', interval: 25, reps: 4, lapses: 1, seen: 6, ok: 5 },
    { front: 'quiet', back: '静かな', due: '2027-01-05', interval: 40, reps: 5, seen: 5, ok: 5 },
    { front: 'weather', back: '天気' },
    { front: 'station', back: '駅' },
    { front: '水の化学式は{{H_2O}}', deck: 'd2', due: '2026-12-12', interval: 2, reps: 1, seen: 2, ok: 1, lapses: 1 },
    { front: '光合成《こうごうせい》', back: '植物が光で養分をつくるはたらき', deck: 'd2' },
  ],
  log: {
    '2026-12-05': { n: 12, ok: 10, fresh: 5 },
    '2026-12-08': { n: 20, ok: 16, fresh: 6 },
    '2026-12-09': { n: 15, ok: 13, fresh: 3 },
    '2026-12-10': { n: 18, ok: 15, fresh: 4 },
  },
});
