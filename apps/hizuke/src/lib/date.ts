/**
 * 日付の基本演算。タイムゾーンの影響を受けないよう、日付は「1970-01-01 からの通し日数（serial）」で扱う。
 * 月は 1〜12。曜日は 0=日〜6=土。
 */
export type YMD = { y: number; m: number; d: number };

export const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'] as const;
export const DAY_MS = 86_400_000;

export const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

export function daysInMonth(y: number, m: number): number {
  return [31, isLeap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
}

export const daysInYear = (y: number) => (isLeap(y) ? 366 : 365);

export function isValid(y: number, m: number, d: number): boolean {
  return Number.isInteger(y) && Number.isInteger(m) && Number.isInteger(d) && y >= 1 && y <= 9999 && m >= 1 && m <= 12 && d >= 1 && d <= daysInMonth(y, m);
}

export function toSerial(y: number, m: number, d: number): number {
  return Math.round(Date.UTC(y, m - 1, d) / DAY_MS) + (y < 100 ? fixSmallYear(y, m, d) : 0);
}

/** Date.UTC は 0〜99 年を 1900 年代として扱うので補正する */
function fixSmallYear(y: number, m: number, d: number): number {
  const dt = new Date(0);
  dt.setUTCFullYear(y, m - 1, d);
  return Math.round(dt.getTime() / DAY_MS) - Math.round(Date.UTC(y, m - 1, d) / DAY_MS);
}

export function fromSerial(s: number): YMD {
  const dt = new Date(s * DAY_MS);
  return { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate() };
}

export const serialOf = (p: YMD) => toSerial(p.y, p.m, p.d);

/** 曜日（0=日） */
export const weekday = (s: number) => (((s + 4) % 7) + 7) % 7;

export const pad2 = (n: number) => String(n).padStart(2, '0');

export function toISO(s: number): string {
  const { y, m, d } = fromSerial(s);
  return `${String(y).padStart(4, '0')}-${pad2(m)}-${pad2(d)}`;
}

/** YYYY-MM-DD → serial（不正なら null） */
export function fromISO(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(iso.trim());
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  return isValid(y, mo, d) ? toSerial(y, mo, d) : null;
}

/** ブラウザの現在地の「今日」 */
export function todaySerial(now: Date = new Date()): number {
  return toSerial(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

/** 2026年12月1日（火） */
export function formatJa(s: number, opts: { weekday?: boolean } = {}): string {
  const { y, m, d } = fromSerial(s);
  return `${y}年${m}月${d}日${opts.weekday === false ? '' : `（${WEEKDAYS[weekday(s)]}）`}`;
}

/** 2026/12/01 */
export const formatSlash = (s: number) => toISO(s).replace(/-/g, '/');

export const addDays = (s: number, n: number) => s + n;

/**
 * n か月後（負なら前）。応当日が無い月は月末にそろえる（1/31 の 1 か月後 → 2/28 または 2/29）。
 * 戻り値の clamped は月末にそろえたかどうか。
 */
export function addMonths(s: number, n: number): { serial: number; clamped: boolean } {
  const { y, m, d } = fromSerial(s);
  const total = y * 12 + (m - 1) + n;
  const ny = Math.floor(total / 12);
  const nm = (total % 12) + 1;
  const last = daysInMonth(ny, nm);
  return { serial: toSerial(ny, nm, Math.min(d, last)), clamped: d > last };
}

export const addYears = (s: number, n: number) => addMonths(s, n * 12);

export function endOfMonth(s: number): number {
  const { y, m } = fromSerial(s);
  return toSerial(y, m, daysInMonth(y, m));
}

export function startOfMonth(s: number): number {
  const { y, m } = fromSerial(s);
  return toSerial(y, m, 1);
}

/** その年の何日目か（1 始まり） */
export function dayOfYear(s: number): number {
  return s - toSerial(fromSerial(s).y, 1, 1) + 1;
}

/** ISO 8601 の週番号 */
export function isoWeek(s: number): { year: number; week: number } {
  const wd = (weekday(s) + 6) % 7; // 月=0
  const thursday = s - wd + 3;
  const year = fromSerial(thursday).y;
  const week = Math.floor((thursday - toSerial(year, 1, 1)) / 7) + 1;
  return { year, week };
}

/**
 * 2 つの日付の差を「○年○か月○日」に分解する（a ≦ b のとき）。
 * 応当日方式: a から年・月を足していき、超えない最大の年月を取り、残りを日数とする。月末の扱いは addMonths と同じ。
 */
export function diffYMD(a: number, b: number): { years: number; months: number; days: number; sign: 1 | -1 } {
  const sign: 1 | -1 = b >= a ? 1 : -1;
  const [from, to] = sign === 1 ? [a, b] : [b, a];
  const f = fromSerial(from);
  const t = fromSerial(to);
  let months = (t.y - f.y) * 12 + (t.m - f.m);
  if (months > 0 && addMonths(from, months).serial > to) months--;
  // 1/31 → 2/28 のように月末にそろえた結果がちょうど to になる場合も 1 か月とみなす
  const anchor = addMonths(from, months).serial;
  return { years: Math.floor(months / 12), months: months % 12, days: to - anchor, sign };
}

/** 満の月数（応当日方式） */
export function fullMonths(a: number, b: number): number {
  const r = diffYMD(a, b);
  return r.sign * (r.years * 12 + r.months);
}

/** 範囲内の曜日ごとの日数 */
export function countWeekdays(from: number, to: number): number[] {
  const c = [0, 0, 0, 0, 0, 0, 0];
  if (to < from) return c;
  const n = to - from + 1;
  const full = Math.floor(n / 7);
  for (let i = 0; i < 7; i++) c[i] = full;
  for (let s = from + full * 7; s <= to; s++) c[weekday(s)]++;
  return c;
}

export const fmtNum = (n: number) => n.toLocaleString('ja-JP');
