/** 集計（予算の残り・1 日あたり・カテゴリ別・前月比・固定費と変動費・貯金率・カレンダー） */
import { addDays, diffDays, inRange, periodOf, shiftPeriod, type Period } from './date.ts';
import { ceil1000 } from './money.ts';
import type { Book, Category, Entry } from './types.ts';

export const inPeriod = (entries: Entry[], p: { start: string; end: string }) => entries.filter((e) => inRange(e.date, p.start, p.end));

export function sum(entries: Entry[], kind: 'expense' | 'income' = 'expense'): number {
  let s = 0;
  for (const e of entries) if (e.kind === kind) s += e.amount;
  return s;
}

export type Level = 'ok' | 'warn' | 'over' | 'none';

/**
 * 使いすぎの段階。
 * over: 予算を超えた / warn: 80% 以上、または日割りのペースより 10% 以上多い / ok: それ以外 / none: 予算なし
 */
export function level(spent: number, budget: number, elapsedRatio = 1): Level {
  if (!budget || budget <= 0) return 'none';
  if (spent > budget) return 'over';
  if (spent >= budget * 0.8) return 'warn';
  if (elapsedRatio < 1 && spent > budget * elapsedRatio * 1.1 && spent >= budget * 0.3) return 'warn';
  return 'ok';
}

export type BudgetSummary = {
  period: Period;
  income: number;
  spent: number;
  budget: number;
  /** 予算の残り（予算なしなら収入 − 支出） */
  remaining: number;
  /** 今日を含む残りの日数 */
  daysLeft: number;
  /** 期間の日数 */
  days: number;
  /** 1 日あたり使える額（残りが 0 以下なら 0） */
  perDay: number;
  level: Level;
  /** 期間のうち過ぎた割合（今日を含む） */
  elapsed: number;
  /** このペースで使うと期間の終わりに何円になるか */
  forecast: number;
};

export function budgetSummary(book: Book, today: string, period?: Period): BudgetSummary {
  const p = period ?? periodOf(today, book.settings.monthStart);
  const list = inPeriod(book.entries, p);
  const spent = sum(list, 'expense');
  const income = sum(list, 'income');
  const budget = Math.max(0, book.settings.budget || 0);
  const days = diffDays(p.start, p.end) + 1;
  const isCurrent = inRange(today, p.start, p.end);
  const passed = isCurrent ? diffDays(p.start, today) + 1 : today > p.end ? days : 0;
  const daysLeft = isCurrent ? diffDays(today, p.end) + 1 : today < p.start ? days : 0;
  const remaining = budget ? budget - spent : income - spent;
  const perDay = daysLeft > 0 && remaining > 0 ? Math.floor(remaining / daysLeft) : 0;
  const elapsed = passed / days;
  const forecast = passed > 0 ? Math.round((spent / passed) * days) : 0;
  return { period: p, income, spent, budget, remaining, daysLeft, days, perDay, level: level(spent, budget, elapsed), elapsed, forecast };
}

export type CatRow = { cat: Category; spent: number; budget: number; remaining: number; level: Level; ratio: number; prev: number };

/** カテゴリ別（支出の多い順。予算だけあるカテゴリも含める） */
export function byCategory(book: Book, p: Period, kind: 'expense' | 'income' = 'expense', elapsed = 1): CatRow[] {
  const cur = new Map<string, number>();
  const prev = new Map<string, number>();
  const prevP = shiftPeriod(p, -1, book.settings.monthStart);
  for (const e of book.entries) {
    if (e.kind !== kind) continue;
    if (inRange(e.date, p.start, p.end)) cur.set(e.cat, (cur.get(e.cat) ?? 0) + e.amount);
    else if (inRange(e.date, prevP.start, prevP.end)) prev.set(e.cat, (prev.get(e.cat) ?? 0) + e.amount);
  }
  const total = [...cur.values()].reduce((a, b) => a + b, 0);
  const rows: CatRow[] = [];
  for (const cat of book.categories) {
    if (cat.kind !== kind) continue;
    const spent = cur.get(cat.id) ?? 0;
    const budget = kind === 'expense' ? (book.settings.catBudget[cat.id] ?? 0) : 0;
    if (!spent && !budget && !prev.get(cat.id)) continue;
    rows.push({ cat, spent, budget, remaining: budget - spent, level: level(spent, budget, elapsed), ratio: total ? spent / total : 0, prev: prev.get(cat.id) ?? 0 });
  }
  // カテゴリが消えた記録も「その他」として数える
  const known = new Set(book.categories.map((c) => c.id));
  let orphan = 0;
  for (const [id, v] of cur) if (!known.has(id)) orphan += v;
  if (orphan) rows.push({ cat: { id: '_unknown', name: '（削除したカテゴリ）', icon: '❔', kind, fixed: false }, spent: orphan, budget: 0, remaining: -orphan, level: 'none', ratio: total ? orphan / total : 0, prev: 0 });
  return rows.sort((a, b) => b.spent - a.spent || b.budget - a.budget);
}

export type FixedSplit = { fixed: number; variable: number; fixedRows: { cat: Category; amount: number }[] };

export function fixedSplit(book: Book, p: Period): FixedSplit {
  const map = new Map(book.categories.map((c) => [c.id, c]));
  let fixed = 0;
  let variable = 0;
  const per = new Map<string, number>();
  for (const e of inPeriod(book.entries, p)) {
    if (e.kind !== 'expense') continue;
    const c = map.get(e.cat);
    if (c?.fixed) {
      fixed += e.amount;
      per.set(c.id, (per.get(c.id) ?? 0) + e.amount);
    } else variable += e.amount;
  }
  const fixedRows = [...per].map(([id, amount]) => ({ cat: map.get(id)!, amount })).sort((a, b) => b.amount - a.amount);
  return { fixed, variable, fixedRows };
}

/** 貯金率（(収入 − 支出) ÷ 収入。収入 0 なら null） */
export function savingRate(income: number, spent: number): number | null {
  if (income <= 0) return null;
  return (income - spent) / income;
}

export type MonthRow = { period: Period; income: number; spent: number };

/** その期間を最後に、n 期間ぶん（古い順） */
export function monthSeries(book: Book, last: Period, n: number): MonthRow[] {
  const out: MonthRow[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const p = shiftPeriod(last, -i, book.settings.monthStart);
    const list = inPeriod(book.entries, p);
    out.push({ period: p, income: sum(list, 'income'), spent: sum(list, 'expense') });
  }
  return out;
}

/** 暦の年（1〜12 月）の月ごとの合計 */
export function yearSeries(book: Book, year: number): { month: number; income: number; spent: number }[] {
  const rows = Array.from({ length: 12 }, (_, i) => ({ month: i + 1, income: 0, spent: 0 }));
  for (const e of book.entries) {
    if (!e.date.startsWith(`${year}-`)) continue;
    const m = Number(e.date.slice(5, 7));
    if (e.kind === 'income') rows[m - 1].income += e.amount;
    else rows[m - 1].spent += e.amount;
  }
  return rows;
}

/** 日ごとの支出・収入（カレンダー用） */
export function dailyTotals(entries: Entry[], start: string, end: string): Map<string, { spent: number; income: number; n: number }> {
  const m = new Map<string, { spent: number; income: number; n: number }>();
  for (let d = start; d <= end; d = addDays(d, 1)) m.set(d, { spent: 0, income: 0, n: 0 });
  for (const e of entries) {
    const r = m.get(e.date);
    if (!r) continue;
    r.n++;
    if (e.kind === 'expense') r.spent += e.amount;
    else r.income += e.amount;
  }
  return m;
}

/** 暦の月のカレンダー（月曜始まり。前後の月の日は null） */
export function calendarGrid(year: number, month: number): (string | null)[][] {
  const first = `${year}-${String(month).padStart(2, '0')}-01`;
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const startWd = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7;
  const cells: (string | null)[] = Array.from({ length: startWd }, () => null);
  for (let d = 0; d < days; d++) cells.push(addDays(first, d));
  while (cells.length % 7) cells.push(null);
  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

export type Frequent = { cat: string; amount: number; memo: string; pay: Entry['pay']; kind: Entry['kind']; count: number };

/** よく使う項目（カテゴリ・金額・メモが同じものの回数。手入力の支出・収入から、直近 120 日） */
export function frequent(entries: Entry[], today: string, n = 6): Frequent[] {
  const from = addDays(today, -120);
  const m = new Map<string, Frequent>();
  for (const e of entries) {
    if (e.recurId || e.src || e.date < from) continue;
    const k = `${e.kind}|${e.cat}|${e.amount}|${e.memo}`;
    const r = m.get(k);
    if (r) r.count++;
    else m.set(k, { cat: e.cat, amount: e.amount, memo: e.memo, pay: e.pay, kind: e.kind, count: 1 });
  }
  return [...m.values()].filter((x) => x.count >= 2).sort((a, b) => b.count - a.count || b.amount - a.amount).slice(0, n);
}

/** 最後に手で入力した記録（「前回と同じ」用） */
export function lastManual(entries: Entry[]): Entry | null {
  let best: Entry | null = null;
  for (const e of entries) if (!e.recurId && !e.src && (!best || e.at > best.at)) best = e;
  return best;
}

/** カテゴリの使い方の多い順（記帳画面のボタンの並び。よく使うものを前に） */
export function catOrder(book: Book, kind: 'expense' | 'income'): Category[] {
  const count = new Map<string, number>();
  for (const e of book.entries.slice(-300)) count.set(e.cat, (count.get(e.cat) ?? 0) + 1);
  const cats = book.categories.filter((c) => c.kind === kind && !c.hidden);
  const base = new Map(cats.map((c, i) => [c.id, i]));
  return cats.sort((a, b) => (count.get(b.id) ?? 0) - (count.get(a.id) ?? 0) || base.get(a.id)! - base.get(b.id)!);
}

export type Suggestion = { cat: Category; avg: number; current: number; suggested: number };

/**
 * 来月の予算の提案: 直近 3 期間のカテゴリ別支出の平均を 1,000 円単位に切り上げ。
 * 予算を超えたカテゴリは、平均と予算の間をとって少しずつ近づける。
 */
export function suggestBudgets(book: Book, last: Period): { total: number; rows: Suggestion[] } {
  const ps = [0, 1, 2].map((i) => shiftPeriod(last, -i, book.settings.monthStart));
  const rows: Suggestion[] = [];
  for (const cat of book.categories) {
    if (cat.kind !== 'expense') continue;
    const vals = ps.map((p) => sum(inPeriod(book.entries, p).filter((e) => e.cat === cat.id)));
    const used = vals.filter((v) => v > 0);
    if (!used.length) continue;
    const avg = vals.reduce((a, b) => a + b, 0) / ps.length;
    const current = book.settings.catBudget[cat.id] ?? 0;
    let suggested = ceil1000(avg);
    if (current && avg > current) suggested = ceil1000((avg + current) / 2);
    rows.push({ cat, avg: Math.round(avg), current, suggested });
  }
  rows.sort((a, b) => b.suggested - a.suggested);
  return { total: rows.reduce((a, r) => a + r.suggested, 0), rows };
}

export type Review = {
  period: Period;
  spent: number;
  income: number;
  budget: number;
  savingRate: number | null;
  over: CatRow[];
  top: CatRow[];
  prevSpent: number;
  daysLogged: number;
};

/** 月末のふりかえり */
export function monthReview(book: Book, p: Period, logDays: string[]): Review {
  const list = inPeriod(book.entries, p);
  const spent = sum(list, 'expense');
  const income = sum(list, 'income');
  const rows = byCategory(book, p);
  const prevP = shiftPeriod(p, -1, book.settings.monthStart);
  return {
    period: p,
    spent,
    income,
    budget: book.settings.budget,
    savingRate: savingRate(income, spent),
    over: rows.filter((r) => r.level === 'over'),
    top: rows.filter((r) => r.spent > 0).slice(0, 3),
    prevSpent: sum(inPeriod(book.entries, prevP), 'expense'),
    daysLogged: logDays.filter((d) => inRange(d, p.start, p.end)).length,
  };
}

/**
 * 先取り貯金の計算。手取り（月）× 割合（%）を 100 円単位に丸めて毎月の額に。
 * 賞与（1 回あたりの手取り）× 賞与の割合 を年 2 回ぶん足して 1 年の額に。
 */
export function sakidori(takeHome: number, rate: number, bonus = 0, bonusRate = 0) {
  const perMonth = Math.round((takeHome * rate) / 100 / 100) * 100;
  const perBonus = Math.round((bonus * bonusRate) / 100 / 100) * 100;
  const yearly = perMonth * 12 + perBonus * 2;
  return { perMonth, perBonus, yearly, usable: takeHome - perMonth, perDay: Math.floor((takeHome - perMonth) / 30), fiveYears: yearly * 5, tenYears: yearly * 10 };
}
