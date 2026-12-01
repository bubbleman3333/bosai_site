/** 記録の集計（連続日数・正答率・習熟度の分布・復習の予定・苦手ランキング） */
import { addDays } from './date.ts';
import { isNew, level, type Level } from './srs.ts';
import type { Card, DayLog } from './types.ts';

const studied = (log: Record<string, DayLog>, d: string) => (log[d]?.n ?? 0) > 0;

/** 連続日数。今日まだでも昨日まで続いていれば途切れていない */
export function streak(log: Record<string, DayLog>, today: string): { days: number; todayDone: boolean } {
  const todayDone = studied(log, today);
  let d = todayDone ? today : addDays(today, -1);
  let n = 0;
  while (studied(log, d)) {
    n++;
    d = addDays(d, -1);
  }
  return { days: n, todayDone };
}

/** いちばん長かった連続日数 */
export function bestStreak(log: Record<string, DayLog>): number {
  const days = Object.keys(log)
    .filter((d) => studied(log, d))
    .sort();
  let best = 0;
  let run = 0;
  let prev = '';
  for (const d of days) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}

/** 直近 days 日（今日を含む）の正答率（%）。学習がなければ null */
export function accuracy(log: Record<string, DayLog>, today: string, days: number): number | null {
  let n = 0;
  let ok = 0;
  for (let i = 0; i < days; i++) {
    const l = log[addDays(today, -i)];
    if (l) {
      n += l.n;
      ok += l.ok;
    }
  }
  return n ? Math.round((ok / n) * 100) : null;
}

export function distribution(cards: Card[]): Record<Level, number> {
  const r: Record<Level, number> = { new: 0, learning: 0, young: 0, mature: 0 };
  for (const c of cards) r[level(c.srs)]++;
  return r;
}

/** 今日から days 日ぶんの復習の予定（期限を過ぎたものは今日に数える） */
export function forecast(cards: Card[], today: string, days: number): { date: string; n: number }[] {
  const out = Array.from({ length: days }, (_, i) => ({ date: addDays(today, i), n: 0 }));
  const last = out[days - 1]?.date ?? today;
  for (const c of cards) {
    if (isNew(c.srs) || !c.srs.due) continue;
    const d = c.srs.due < today ? today : c.srs.due;
    if (d > last) continue;
    const i = out.findIndex((x) => x.date === d);
    if (i >= 0) out[i].n++;
  }
  return out;
}

/** 直近 days 日の学習の数（古い順） */
export function history(log: Record<string, DayLog>, today: string, days: number) {
  return Array.from({ length: days }, (_, i) => {
    const date = addDays(today, i - days + 1);
    const l = log[date];
    return { date, n: l?.n ?? 0, ok: l?.ok ?? 0 };
  });
}

/** 苦手ランキング（忘れた回数 → 正答率の低さ → 係数の低さ） */
export function weakRanking(cards: Card[], n = 10): Card[] {
  const rate = (c: Card) => (c.seen ? c.ok / c.seen : 1);
  return cards
    .filter((c) => c.seen > 0 && (c.srs.lapses > 0 || rate(c) < 1 || c.srs.ease < 2.5))
    .sort((a, b) => b.srs.lapses - a.srs.lapses || rate(a) - rate(b) || a.srs.ease - b.srs.ease || b.seen - a.seen)
    .slice(0, n);
}
