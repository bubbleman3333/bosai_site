/** 日付（YYYY-MM-DD の文字列）の計算。タイムゾーンのずれを避けるため、すべて UTC の暦で計算する */

export const pad = (n: number) => String(n).padStart(2, '0');

export function ymd(y: number, m: number, d: number): string {
  const t = new Date(Date.UTC(y, m - 1, d));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

/** 端末の今日（ローカル時刻） */
export function todayStr(now: number = Date.now()): string {
  const d = new Date(now);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parts(s: string): [number, number, number] {
  const [y, m, d] = s.split('-').map(Number);
  return [y, m, d];
}

export const isYmd = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && ymd(...parts(s)) === s;

export function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** day が月末より大きければ月末にする */
export function clampDay(y: number, m: number, day: number): string {
  return ymd(y, m, Math.min(Math.max(1, day), daysInMonth(y, m)));
}

export function addDays(s: string, n: number): string {
  const [y, m, d] = parts(s);
  return ymd(y, m, d + n);
}

/** 月を足す（日は月末に丸める） */
export function addMonths(s: string, n: number): string {
  const [y, m, d] = parts(s);
  const t = new Date(Date.UTC(y, m - 1 + n, 1));
  return clampDay(t.getUTCFullYear(), t.getUTCMonth() + 1, d);
}

/** a から b までの日数（b - a） */
export function diffDays(a: string, b: string): number {
  const [y1, m1, d1] = parts(a);
  const [y2, m2, d2] = parts(b);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}

/** 0 = 日曜 */
export function weekday(s: string): number {
  const [y, m, d] = parts(s);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

const WD = ['日', '月', '火', '水', '木', '金', '土'];
export const wdLabel = (s: string) => WD[weekday(s)];

/** 12/1（月） */
export function shortLabel(s: string): string {
  const [, m, d] = parts(s);
  return `${m}/${d}（${wdLabel(s)}）`;
}

export type Period = {
  /** 期間の名前のもとになる年月（YYYY-MM）。始まる日の年月 */
  key: string;
  /** 始まりの日（この日を含む） */
  start: string;
  /** 終わりの日（この日を含む） */
  end: string;
  /** 2026年12月 / 12/25〜1/24 */
  label: string;
};

/**
 * 給料日から始まる月。monthStart=25 なら 11/25〜12/24 が「11月25日からの月」。
 * monthStart=1 ならふつうの暦の月。月末より大きい日（31 など）は、その月の月末から始まる。
 */
export function periodOf(date: string, monthStart: number): Period {
  const ms = Math.min(Math.max(1, Math.floor(monthStart) || 1), 31);
  const [y, m] = parts(date);
  let start = clampDay(y, m, ms);
  if (date < start) {
    const py = m === 1 ? y - 1 : y;
    const pm = m === 1 ? 12 : m - 1;
    start = clampDay(py, pm, ms);
  }
  const [sy, sm] = parts(start);
  const ny = sm === 12 ? sy + 1 : sy;
  const nm = sm === 12 ? 1 : sm + 1;
  const end = addDays(clampDay(ny, nm, ms), -1);
  return { key: `${sy}-${pad(sm)}`, start, end, label: periodLabel(start, end, ms) };
}

function periodLabel(start: string, end: string, ms: number): string {
  const [sy, sm, sd] = parts(start);
  if (ms === 1) return `${sy}年${sm}月`;
  const [, em, ed] = parts(end);
  return `${sy}年${sm}月${sd}日〜${em}月${ed}日`;
}

/** n 期間ずらす */
export function shiftPeriod(p: Period, n: number, monthStart: number): Period {
  let cur = p;
  for (let i = 0; i < Math.abs(n); i++) cur = periodOf(n > 0 ? addDays(cur.end, 1) : addDays(cur.start, -1), monthStart);
  return cur;
}

export const inRange = (d: string, start: string, end: string) => d >= start && d <= end;
