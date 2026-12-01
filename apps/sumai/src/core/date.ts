/** 日付の小さな関数（タイムゾーンに左右されないよう、年月日の数字だけで扱う） */

export const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
export const yearDays = (y: number) => (isLeap(y) ? 366 : 365);
/** m は 1〜12 */
export function daysInMonth(y: number, m: number): number {
  if (m === 2) return isLeap(y) ? 29 : 28;
  return [4, 6, 9, 11].includes(m) ? 30 : 31;
}

/** 'YYYY-MM-DD' を年月日に。存在しない日付は null */
export function parseYmd(s: string | undefined | null): { y: number; m: number; d: number } | null {
  const r = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s ?? '').trim());
  if (!r) return null;
  const y = +r[1];
  const m = +r[2];
  const d = +r[3];
  if (y < 1900 || y > 2200 || m < 1 || m > 12 || d < 1 || d > daysInMonth(y, m)) return null;
  return { y, m, d };
}

const pad = (n: number) => String(n).padStart(2, '0');
export const ymd = (dt: Date) => `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
export const jpDate = (s: string) => {
  const p = parseYmd(s);
  return p ? `${p.y} 年 ${p.m} 月 ${p.d} 日` : '';
};
