/** 定期の支出・収入の自動追加と、クレジットカードの引き落とし日 */
import { addDays, clampDay, inRange, parts, ymd } from './date.ts';
import type { Book, Card, Entry, Recurring } from './types.ts';

/** from より後、to 以下で、この定期が発生する日（古い順） */
export function occurrences(r: Recurring, from: string, to: string): string[] {
  const out: string[] = [];
  if (to < r.start) return out;
  const [fy] = parts(from);
  const [ty, tm] = parts(to);
  if (r.every === 'monthly') {
    let [y, m] = parts(from < r.start ? r.start : from);
    for (let guard = 0; guard < 1200; guard++) {
      if (y > ty || (y === ty && m > tm)) break;
      const d = clampDay(y, m, r.day);
      if (d > from && d <= to && d >= r.start) out.push(d);
      m++;
      if (m > 12) {
        m = 1;
        y++;
      }
    }
  } else {
    for (let y = Math.min(fy, Number(r.start.slice(0, 4))); y <= ty; y++) {
      const d = clampDay(y, r.month || 1, r.day);
      if (d > from && d <= to && d >= r.start) out.push(d);
    }
  }
  return out;
}

let seq = 0;
export const newId = (prefix = 'e') => `${prefix}${Date.now().toString(36)}${(seq++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/**
 * 今日までに発生した定期の記録を追加する（何度呼んでも同じ日の分を二重に足さない）。
 * 長いあいだ開かなかったときも、たまった分を全部追加する（最大 3 年分）。
 */
export function applyRecurring(book: Book, today: string, now = Date.now()): { book: Book; added: Entry[] } {
  const added: Entry[] = [];
  const floor = addDays(today, -366 * 3);
  const recurring = book.recurring.map((r) => {
    if (r.paused) return r;
    const from = r.done < floor ? floor : r.done;
    const ds = occurrences(r, from, today);
    for (const d of ds) {
      // 念のため、同じ定期・同じ日の記録がすでにあれば足さない
      if (book.entries.some((e) => e.recurId === r.id && e.date === d)) continue;
      added.push({ id: newId(), date: d, amount: r.amount, kind: r.kind, cat: r.cat, pay: r.pay, memo: r.memo, cardId: r.cardId, recurId: r.id, at: now });
    }
    return r.done < today ? { ...r, done: today } : r;
  });
  if (!added.length && recurring.every((r, i) => r === book.recurring[i])) return { book, added };
  return { book: { ...book, recurring, entries: [...book.entries, ...added] }, added };
}

/** 新しい定期を作るとき: 今日の分はまだ追加しない（start の前日まで済み） */
export function initialDone(start: string): string {
  return addDays(start, -1);
}

/** 次に発生する日（今日より後） */
export function nextOccurrence(r: Recurring, today: string): string | null {
  const [y] = parts(today);
  const ds = occurrences(r, r.done > today ? r.done : today, ymd(y + 2, 12, 31));
  return ds[0] ?? null;
}

export type Statement = {
  card: Card;
  /** 利用期間（締め日の翌日〜締め日） */
  from: string;
  to: string;
  /** 引き落とし日 */
  payDate: string;
  amount: number;
  count: number;
};

/** 締め日 close の月 y/m の利用期間 */
function cycle(card: Card, y: number, m: number): { from: string; to: string; payDate: string } {
  const to = clampDay(y, m, card.close);
  const py = m === 1 ? y - 1 : y;
  const pm = m === 1 ? 12 : m - 1;
  const from = addDays(clampDay(py, pm, card.close), 1);
  const lag = Math.max(0, Math.min(3, Math.floor(card.lag ?? 1)));
  const t = new Date(Date.UTC(y, m - 1 + lag, 1));
  const payDate = clampDay(t.getUTCFullYear(), t.getUTCMonth() + 1, card.pay);
  return { from, to, payDate };
}

/**
 * これから引き落とされる請求（今日より後の引き落とし日のもの）。
 * 例: 末締め・翌月 27 日払いなら、11 月の利用分は 12/27 に引き落とし。
 */
export function upcomingStatements(book: Book, card: Card, today: string, n = 2): Statement[] {
  const [y, m] = parts(today);
  const out: Statement[] = [];
  for (let k = -4; k <= 2 && out.length < n; k++) {
    const t = new Date(Date.UTC(y, m - 1 + k, 1));
    const c = cycle(card, t.getUTCFullYear(), t.getUTCMonth() + 1);
    if (c.payDate < today) continue;
    const list = book.entries.filter((e) => e.kind === 'expense' && e.pay === 'card' && e.cardId === card.id && inRange(e.date, c.from, c.to));
    out.push({ card, ...c, amount: list.reduce((a, e) => a + e.amount, 0), count: list.length });
  }
  return out;
}
