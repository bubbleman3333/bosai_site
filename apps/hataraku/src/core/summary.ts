/** 保存データから 1 か月のタイムカードを集計する（画面・印刷・CSV で同じ結果を使う） */
import type { DayEntry, TimecardRow } from './csv.ts';
import type { Hours } from './pay.ts';
import type { Data } from './store.ts';
import { monthDates, roundMonth30, type Rounding } from './time.ts';
import { calcDay, classifyMonth, type MonthResult, type Rules } from './work.ts';

export const EMPTY_ENTRY: DayEntry = { start: '', end: '', brk: '', kind: 'auto', memo: '' };

export function monthOf(days: Record<string, DayEntry>, ym: string, rules: Rules, rounding: Rounding): MonthResult {
  return classifyMonth(
    monthDates(ym).map((date) => {
      const e = days[date] ?? EMPTY_ENTRY;
      return { date, kind: e.kind, calc: calcDay(e, rounding) };
    }),
    rules,
  );
}

export const monthOfData = (d: Data, ym = d.month) => monthOf(d.days, ym, d.rules, d.rounding);

/** 残業代の計算に使う時間（分）。month30 のときは 1 か月の合計ごとに 30 分未満切り捨て・以上切り上げ */
export function payHours(m: MonthResult, rounding: Rounding): Hours {
  const t = m.total;
  const h: Hours = { reg: t.reg, inOT: t.inOT, ot: t.ot, ot60: t.ot60, hol: t.hol, night: t.night };
  if (rounding.mode !== 'month30') return h;
  return { reg: h.reg, inOT: roundMonth30(h.inOT), ot: roundMonth30(h.ot), ot60: roundMonth30(h.ot60), hol: roundMonth30(h.hol), night: roundMonth30(h.night) };
}

export function timecardRows(m: MonthResult, days: Record<string, DayEntry>): TimecardRow[] {
  return m.rows
    .filter((r) => days[r.date])
    .map((r) => ({ date: r.date, entry: days[r.date], work: r.calc.work, night: r.b.night, reg: r.b.reg, inOT: r.b.inOT, ot: r.b.ot, ot60: r.b.ot60, hol: r.b.hol, brk: r.calc.brk }));
}
