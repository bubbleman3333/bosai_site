/**
 * 日付の小さな道具。日付は "YYYY-MM-DD" の文字列、内部計算は UTC の通し日（1970-01-01 = 0）で行い、
 * 端末のタイムゾーンに左右されないようにする。
 */
export const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'] as const;

export function isYmd(s: unknown): s is string {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  return m >= 1 && m <= 12 && d >= 1 && d <= daysInMonth(y, m);
}

export function isHm(s: unknown): s is string {
  return typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
}

export function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function toSerial(ymd: string): number {
  const [y, m, d] = ymd.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86400000);
}

export function fromSerial(n: number): string {
  const dt = new Date(n * 86400000);
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

export const pad = (n: number) => String(n).padStart(2, '0');

export function weekdayOf(ymd: string): number {
  return (((toSerial(ymd) + 4) % 7) + 7) % 7;
}

export function addDays(ymd: string, n: number): string {
  return fromSerial(toSerial(ymd) + n);
}

/** 日本時間の今日 */
export function todayJst(now = Date.now()): string {
  return fromSerial(Math.floor((now + 9 * 3600000) / 86400000));
}

/** 12/5（金） */
export function shortJa(ymd: string): string {
  const [, m, d] = ymd.split('-').map(Number);
  return `${m}/${d}（${WEEKDAYS[weekdayOf(ymd)]}）`;
}

/** 2026年12月5日（金） */
export function longJa(ymd: string): string {
  const [y, m, d] = ymd.split('-').map(Number);
  return `${y}年${m}月${d}日（${WEEKDAYS[weekdayOf(ymd)]}）`;
}

export function timeRange(start?: string, end?: string): string {
  if (!start) return '';
  return end ? `${start}〜${end}` : `${start}〜`;
}

/** from〜to の連続した日付（曜日の絞り込みつき。最大 120 日） */
export function dateRange(from: string, to: string, weekdays: number[] | null = null, max = 120): string[] {
  if (!isYmd(from) || !isYmd(to)) return [];
  let a = toSerial(from);
  let b = toSerial(to);
  if (a > b) [a, b] = [b, a];
  const out: string[] = [];
  for (let s = a; s <= b && out.length < max; s++) {
    const ymd = fromSerial(s);
    if (!weekdays || weekdays.includes(weekdayOf(ymd))) out.push(ymd);
  }
  return out;
}

/** カレンダーの 1 か月分（前後の空きは null。日曜はじまり） */
export function monthGrid(y: number, m: number): Array<string | null> {
  const first = `${y}-${pad(m)}-01`;
  const lead = weekdayOf(first);
  const n = daysInMonth(y, m);
  const cells: Array<string | null> = Array.from({ length: lead }, () => null);
  for (let d = 1; d <= n; d++) cells.push(`${y}-${pad(m)}-${pad(d)}`);
  while (cells.length % 7) cells.push(null);
  return cells;
}

/** 締め切りまでの日数（今日なら 0、過ぎていれば負） */
export function daysUntil(ymd: string, now = Date.now()): number {
  return toSerial(ymd) - toSerial(todayJst(now));
}
