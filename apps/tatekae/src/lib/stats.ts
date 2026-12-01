/** 集計（カテゴリ別・日別・メンバー別）。金額は基準通貨の最小単位 */
import { CATEGORIES, categoryOf, guessCategory } from './categories.ts';
import { expenseTotal } from './settle.ts';
import type { Group } from './types.ts';

export function categoryTotals(g: Group): Array<{ id: string; total: number }> {
  const map = new Map<string, number>();
  for (const e of g.expenses) {
    let t: number;
    try {
      t = expenseTotal(e, g);
    } catch {
      continue;
    }
    const id = categoryOf(e.category ?? guessCategory(e.memo)).id;
    map.set(id, (map.get(id) ?? 0) + t);
  }
  return CATEGORIES.filter((c) => map.has(c.id))
    .map((c) => ({ id: c.id, total: map.get(c.id)! }))
    .sort((a, b) => b.total - a.total);
}

export function dailyTotals(g: Group): Array<{ date: string; total: number; count: number }> {
  const map = new Map<string, { total: number; count: number }>();
  for (const e of g.expenses) {
    let t: number;
    try {
      t = expenseTotal(e, g);
    } catch {
      continue;
    }
    const cur = map.get(e.date) ?? { total: 0, count: 0 };
    map.set(e.date, { total: cur.total + t, count: cur.count + 1 });
  }
  return [...map.entries()].map(([date, v]) => ({ date, ...v })).sort((a, b) => (a.date < b.date ? -1 : 1));
}

/** よく使うメモ（新しい順・重複なし） */
export function recentMemos(g: Group, limit = 8): string[] {
  const out: string[] = [];
  for (let i = g.expenses.length - 1; i >= 0 && out.length < limit; i--) {
    const m = g.expenses[i].memo.trim();
    if (m && !out.includes(m)) out.push(m);
  }
  return out;
}

/** 最近の金額（同じ通貨・新しい順・重複なし） */
export function recentAmounts(g: Group, currency: string, limit = 4): number[] {
  const out: number[] = [];
  for (let i = g.expenses.length - 1; i >= 0 && out.length < limit; i--) {
    const e = g.expenses[i];
    if (e.currency === currency && !out.includes(e.amount)) out.push(e.amount);
  }
  return out;
}
