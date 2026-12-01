/**
 * 営業日の計算。土日・祝日（振替休日・国民の休日を含む）と、会社の休み（年末年始など）を除く。
 */
import { fromSerial, toSerial, weekday, fromISO, toISO } from './date.ts';
import { holidayName } from './holidays.ts';

export type ClosedRule =
  /** 毎年の期間（月日。12/29〜1/3 のように年をまたいでもよい） */
  | { type: 'annual'; label: string; from: [number, number]; to: [number, number] }
  /** 特定の日付 */
  | { type: 'date'; label: string; date: string };

export type BizOptions = {
  /** 休みにする曜日（0=日〜6=土） */
  closedWeekdays: number[];
  /** 祝日を休みにする */
  holidays: boolean;
  /** 会社の休み */
  closed: ClosedRule[];
};

export const DEFAULT_BIZ: BizOptions = { closedWeekdays: [0, 6], holidays: true, closed: [] };

export const PRESET_CLOSED: Array<{ id: string; rule: ClosedRule }> = [
  { id: 'nenmatsu', rule: { type: 'annual', label: '年末年始（12/29〜1/3）', from: [12, 29], to: [1, 3] } },
  { id: 'obon', rule: { type: 'annual', label: 'お盆（8/13〜8/16）', from: [8, 13], to: [8, 16] } },
  { id: 'gw', rule: { type: 'annual', label: 'GW の平日（5/1〜5/2）', from: [5, 1], to: [5, 2] } },
];

const md = (m: number, d: number) => m * 100 + d;

function closedLabel(s: number, rules: ClosedRule[]): string | null {
  const { m, d } = fromSerial(s);
  const v = md(m, d);
  for (const r of rules) {
    if (r.type === 'date') {
      if (fromISO(r.date) === s) return r.label || '会社の休み';
    } else {
      const a = md(...r.from);
      const b = md(...r.to);
      if (a <= b ? v >= a && v <= b : v >= a || v <= b) return r.label;
    }
  }
  return null;
}

/** 休みの理由（営業日なら null） */
export function closedReason(s: number, o: BizOptions): string | null {
  const wd = weekday(s);
  if (o.holidays) {
    const h = holidayName(s);
    if (h) return h;
  }
  if (o.closedWeekdays.includes(wd)) return wd === 0 ? '日曜' : wd === 6 ? '土曜' : `${'日月火水木金土'[wd]}曜（定休日）`;
  return closedLabel(s, o.closed);
}

export const isBusinessDay = (s: number, o: BizOptions) => closedReason(s, o) === null;

/** from〜to（両端を含む）の営業日数と、休みの内訳 */
export function countBusinessDays(from: number, to: number, o: BizOptions) {
  const sign = to >= from ? 1 : -1;
  const [a, b] = sign === 1 ? [from, to] : [to, from];
  let business = 0;
  let weekend = 0;
  let holiday = 0;
  let company = 0;
  const offs: Array<{ serial: number; reason: string }> = [];
  for (let s = a; s <= b; s++) {
    const wd = weekday(s);
    const h = o.holidays ? holidayName(s) : null;
    if (h) {
      holiday++;
      offs.push({ serial: s, reason: h });
    } else if (o.closedWeekdays.includes(wd)) weekend++;
    else {
      const c = closedLabel(s, o.closed);
      if (c) {
        company++;
        offs.push({ serial: s, reason: c });
      } else business++;
    }
  }
  return { business, weekend, holiday, company, total: b - a + 1, offs, sign };
}

/**
 * n 営業日後（負なら前）。起点の日は数えない（翌営業日が 1 営業日後）。
 * n = 0 のときは、起点が休みなら次の営業日。
 */
export function addBusinessDays(start: number, n: number, o: BizOptions): number {
  if (o.closedWeekdays.length >= 7) return start;
  let s = start;
  if (n === 0) {
    while (!isBusinessDay(s, o)) s++;
    return s;
  }
  const step = n > 0 ? 1 : -1;
  let left = Math.abs(n);
  let guard = 0;
  while (left > 0 && guard++ < 100_000) {
    s += step;
    if (isBusinessDay(s, o)) left--;
  }
  return s;
}

/** 休みなら次（または前）の営業日にずらす */
export function rollToBusinessDay(s: number, o: BizOptions, dir: 1 | -1 = 1): number {
  if (o.closedWeekdays.length >= 7) return s;
  let x = s;
  let guard = 0;
  while (!isBusinessDay(x, o) && guard++ < 1000) x += dir;
  return x;
}

/** 月の営業日（第 n 営業日・最終営業日） */
export function nthBusinessDayOfMonth(y: number, m: number, n: number, o: BizOptions): number | null {
  const first = toSerial(y, m, 1);
  const last = toSerial(m === 12 ? y + 1 : y, m === 12 ? 1 : m + 1, 1) - 1;
  if (n > 0) {
    let c = 0;
    for (let s = first; s <= last; s++) if (isBusinessDay(s, o) && ++c === n) return s;
  } else {
    let c = 0;
    for (let s = last; s >= first; s--) if (isBusinessDay(s, o) && ++c === -n) return s;
  }
  return null;
}

/** URL 用の短い表現 */
export function encodeBiz(o: BizOptions): string {
  const parts = [`w${o.closedWeekdays.slice().sort().join('')}`, o.holidays ? 'h1' : 'h0'];
  for (const r of o.closed) {
    if (r.type === 'annual') parts.push(`a${r.from.join('.')}-${r.to.join('.')}~${r.label}`);
    else parts.push(`d${r.date}~${r.label}`);
  }
  return parts.join('|');
}

export function decodeBiz(v: string | null): BizOptions | null {
  if (!v) return null;
  const o: BizOptions = { closedWeekdays: [], holidays: true, closed: [] };
  for (const p of v.split('|')) {
    if (/^w[0-6]*$/.test(p)) o.closedWeekdays = [...new Set([...p.slice(1)].map(Number))];
    else if (p === 'h0' || p === 'h1') o.holidays = p === 'h1';
    else if (p.startsWith('a')) {
      const m = /^a(\d{1,2})\.(\d{1,2})-(\d{1,2})\.(\d{1,2})~(.*)$/.exec(p);
      if (m) o.closed.push({ type: 'annual', from: [Number(m[1]), Number(m[2])], to: [Number(m[3]), Number(m[4])], label: m[5].slice(0, 40) });
    } else if (p.startsWith('d')) {
      const m = /^d(\d{4}-\d{2}-\d{2})~(.*)$/.exec(p);
      if (m && fromISO(m[1]) !== null) o.closed.push({ type: 'date', date: toISO(fromISO(m[1])!), label: m[2].slice(0, 40) });
    }
  }
  return o;
}
