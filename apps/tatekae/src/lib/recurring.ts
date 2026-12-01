/** 定期支出（毎月くり返す支出）の自動追加 */
import { newId } from './id.ts';
import type { Expense, Group, Recurring } from './types.ts';

const ym = (d: string) => d.slice(0, 7);

export function nextMonth(m: string): string {
  const [y, mo] = m.split('-').map(Number);
  return mo === 12 ? `${y + 1}-01` : `${y}-${String(mo + 1).padStart(2, '0')}`;
}

/**
 * まだ追加していない月の分を追加した Group を返す（変化がなければ同じオブジェクト）。
 * 今月分は「その日」を過ぎてから追加する。一度に追加するのは 1 件につき最大 24 か月分
 */
export function applyRecurring(g: Group, todayStr: string, makeId: () => string = () => newId('e')): Group {
  if (!g.recurring?.length) return g;
  const thisMonth = ym(todayStr);
  const day = Number(todayStr.slice(8, 10));
  const added: Expense[] = [];
  const recurring = g.recurring.map((r) => {
    let m = r.lastMonth;
    let last = r.lastMonth;
    for (let k = 0; k < 24; k++) {
      m = nextMonth(m);
      if (m > thisMonth || (m === thisMonth && day < r.day)) break;
      added.push({
        id: makeId(),
        payerId: r.payerId,
        amount: r.amount,
        currency: r.currency,
        memo: r.memo,
        date: `${m}-${String(r.day).padStart(2, '0')}`,
        split: r.split,
        ...(r.category ? { category: r.category } : {}),
        recurringId: r.id,
      });
      last = m;
    }
    return last === r.lastMonth ? r : { ...r, lastMonth: last };
  });
  if (!added.length) return g;
  return { ...g, expenses: [...g.expenses, ...added], recurring };
}

/** 立替から定期支出を作る（その立替の月を追加済みとする） */
export function recurringFrom(e: Expense, id = newId('r')): Recurring {
  return {
    id,
    payerId: e.payerId,
    amount: e.amount,
    currency: e.currency,
    memo: e.memo,
    ...(e.category ? { category: e.category } : {}),
    split: e.split,
    day: Math.min(28, Math.max(1, Number(e.date.slice(8, 10)) || 1)),
    lastMonth: ym(e.date),
  };
}
