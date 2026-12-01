/** 習慣化: 連続記録日数・つけ忘れのやさしい案内・達成バッジ */
import { addDays, diffDays } from './date.ts';
import type { Book, Habit } from './types.ts';

/** 記録した日を足す（昇順・重複なし） */
export function addDay(days: string[], d: string): string[] {
  if (days.includes(d)) return days;
  return [...days, d].sort();
}

/**
 * 連続記録日数。今日つけていなくても、昨日まで続いていれば途切れていない扱い（今日はまだ間に合う）。
 */
export function streak(days: string[], today: string): { current: number; best: number; todayDone: boolean } {
  const set = new Set(days);
  const todayDone = set.has(today);
  let cur = 0;
  let d = todayDone ? today : addDays(today, -1);
  while (set.has(d)) {
    cur++;
    d = addDays(d, -1);
  }
  let best = 0;
  let run = 0;
  let prev = '';
  for (const x of [...set].sort()) {
    run = prev && diffDays(prev, x) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = x;
  }
  return { current: cur, best: Math.max(best, cur), todayDone };
}

export type Nudge = { kind: 'welcome' | 'yesterday' | 'back' | 'none'; days: number };

/** アプリを開いたときの、つけ忘れの案内（責めない言い方を画面側で） */
export function nudge(days: string[], today: string, hasEntries: boolean): Nudge {
  if (!hasEntries && !days.length) return { kind: 'welcome', days: 0 };
  if (days.includes(today)) return { kind: 'none', days: 0 };
  const last = days[days.length - 1];
  if (!last) return { kind: 'yesterday', days: 1 };
  const gap = diffDays(last, today);
  if (gap <= 1) return { kind: 'yesterday', days: 1 };
  return { kind: 'back', days: gap };
}

export type Badge = { id: string; name: string; icon: string; desc: string };

/** 独自の達成バッジ */
export const BADGES: Badge[] = [
  { id: 'first', name: 'はじめの一歩', icon: '🌱', desc: 'はじめて記帳した' },
  { id: 'streak3', name: '三日坊主こえ', icon: '🔥', desc: '3 日続けて記録した' },
  { id: 'streak7', name: '一週間つづいた', icon: '📅', desc: '7 日続けて記録した' },
  { id: 'streak30', name: 'ひと月の習慣', icon: '🏅', desc: '30 日続けて記録した' },
  { id: 'streak100', name: '百日の家計簿', icon: '👑', desc: '100 日続けて記録した' },
  { id: 'entries100', name: '記帳 100 回', icon: '💯', desc: '記録が 100 件になった' },
  { id: 'budget', name: '予算を決めた', icon: '🎯', desc: '月の予算を設定した' },
  { id: 'kept', name: '予算内でやりくり', icon: '🐷', desc: '予算内で 1 か月を終えた' },
  { id: 'saver20', name: '貯金率 20%', icon: '💰', desc: '1 か月の貯金率が 20% 以上になった' },
  { id: 'recurring', name: '自動で記録', icon: '🔁', desc: '定期の支出・収入を登録した' },
  { id: 'backup', name: 'そなえあり', icon: '💾', desc: 'バックアップを書き出した' },
  { id: 'review', name: 'ふりかえり上手', icon: '📝', desc: '月末のふりかえりを見た' },
];

export type BadgeFacts = {
  streakBest: number;
  entries: number;
  hasBudget: boolean;
  keptMonth: boolean;
  saver20: boolean;
  hasRecurring: boolean;
  backedUp: boolean;
  reviewed: boolean;
};

export function earned(f: BadgeFacts): string[] {
  const out: string[] = [];
  if (f.entries >= 1) out.push('first');
  if (f.streakBest >= 3) out.push('streak3');
  if (f.streakBest >= 7) out.push('streak7');
  if (f.streakBest >= 30) out.push('streak30');
  if (f.streakBest >= 100) out.push('streak100');
  if (f.entries >= 100) out.push('entries100');
  if (f.hasBudget) out.push('budget');
  if (f.keptMonth) out.push('kept');
  if (f.saver20) out.push('saver20');
  if (f.hasRecurring) out.push('recurring');
  if (f.backedUp) out.push('backup');
  if (f.reviewed) out.push('review');
  return out;
}

/** 新しく獲得したバッジを記録して、その id を返す */
export function updateBadges(h: Habit, facts: BadgeFacts, today: string): { habit: Habit; fresh: string[] } {
  const fresh = earned(facts).filter((id) => !h.badges[id]);
  if (!fresh.length) return { habit: h, fresh };
  const badges = { ...h.badges };
  for (const id of fresh) badges[id] = today;
  return { habit: { ...h, badges }, fresh };
}

export const entriesCount = (books: Book[]) => books.reduce((a, b) => a + b.entries.length, 0);
