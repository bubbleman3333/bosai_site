/** 今日の学習の並び（復習の期限が来たカード＋新しいカード） */
import { isDue, isNew } from './srs.ts';
import type { Card, Data } from './types.ts';

export type QueueOpts = {
  decks?: string[] | null;
  today: string;
  newLimit: number;
  reviewLimit: number;
  /** 今日すでに学んだ新しいカードの数（上限から引く） */
  newDone?: number;
  /** 今日すでに復習した数（上限から引く） */
  reviewDone?: number;
  shuffle?: boolean;
  /** 苦手だけ（忘れたことがある・正答率が低い・係数が低い） */
  weakOnly?: boolean;
  /** 期限前のカードも全部（予定は変えない練習） */
  cram?: boolean;
  rng?: () => number;
};

export function isWeak(c: Card): boolean {
  if (isNew(c.srs)) return false;
  return c.srs.lapses > 0 || c.srs.ease < 2.3 || (c.seen >= 3 && c.ok / c.seen < 0.7);
}

export function shuffled<T>(xs: T[], rng: () => number = Math.random): T[] {
  const a = xs.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const inDecks = (c: Card, decks?: string[] | null) => !decks || decks.length === 0 || decks.includes(c.deck);

/** 期限の古い順（同じ日なら作った順） */
const byDue = (a: Card, b: Card) => (a.srs.due < b.srs.due ? -1 : a.srs.due > b.srs.due ? 1 : a.created - b.created);

export function counts(cards: Card[], o: QueueOpts) {
  const own = cards.filter((c) => inDecks(c, o.decks));
  const due = own.filter((c) => isDue(c, o.today)).length;
  const fresh = own.filter((c) => isNew(c.srs)).length;
  const reviewLeft = Math.max(0, o.reviewLimit - (o.reviewDone ?? 0));
  const newLeft = Math.max(0, o.newLimit - (o.newDone ?? 0));
  return { total: own.length, due, fresh, dueToday: Math.min(due, reviewLeft), newToday: Math.min(fresh, newLeft) };
}

/** 学習の並びを作る。復習が先、新しいカードはあと（混ぜるときはシャッフル） */
export function buildQueue(cards: Card[], o: QueueOpts): Card[] {
  const own = cards.filter((c) => inDecks(c, o.decks));
  const rng = o.rng ?? Math.random;
  if (o.cram) {
    const list = o.weakOnly ? own.filter(isWeak) : own;
    return o.shuffle ? shuffled(list, rng) : list.slice().sort((a, b) => a.created - b.created);
  }
  if (o.weakOnly) {
    const list = own.filter((c) => isWeak(c) && isDue(c, o.today)).sort(byDue);
    return o.shuffle ? shuffled(list, rng) : list;
  }
  const reviewLeft = Math.max(0, o.reviewLimit - (o.reviewDone ?? 0));
  const newLeft = Math.max(0, o.newLimit - (o.newDone ?? 0));
  const due = own.filter((c) => isDue(c, o.today)).sort(byDue).slice(0, reviewLeft);
  const fresh = own
    .filter((c) => isNew(c.srs))
    .sort((a, b) => a.created - b.created)
    .slice(0, newLeft);
  return o.shuffle ? shuffled([...due, ...fresh], rng) : [...due, ...fresh];
}

/** 今日学んだ新しいカード・復習の数 */
export function doneToday(d: Data, today: string) {
  const l = d.log[today];
  return { newDone: l?.fresh ?? 0, reviewDone: l ? l.n - l.fresh : 0 };
}
