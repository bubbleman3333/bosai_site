/** 日付（YYYY-MM-DD の文字列）の小さな道具。時刻は扱わず、端末の暦の日付で数える */

export const pad = (n: number) => String(n).padStart(2, '0');

export function todayStr(d = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function isDate(s: unknown): s is string {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  return m >= 1 && m <= 12 && d >= 1 && d <= daysInMonth(y, m);
}

export function parts(s: string): [number, number, number] {
  const [y, m, d] = s.split('-').map(Number);
  return [y, m, d];
}

export const fmt = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;

/** その月の日数（m は 1〜12） */
export function daysInMonth(y: number, m: number): number {
  return new Date(y, m, 0).getDate();
}

const toUtc = (s: string) => {
  const [y, m, d] = parts(s);
  return Date.UTC(y, m - 1, d);
};

/** a から b までの日数（b が後なら正） */
export function diffDays(a: string, b: string): number {
  return Math.round((toUtc(b) - toUtc(a)) / 86_400_000);
}

export function addDays(s: string, n: number): string {
  const t = new Date(toUtc(s) + n * 86_400_000);
  return fmt(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
}

/** n か月後（月末は丸める: 1/31 の 1 か月後は 2/28） */
export function addMonths(s: string, n: number): string {
  const [y, m, d] = parts(s);
  const idx = y * 12 + (m - 1) + n;
  const ny = Math.floor(idx / 12);
  const nm = (idx % 12) + 1;
  return fmt(ny, nm, Math.min(d, daysInMonth(ny, nm)));
}

/**
 * 誕生日から今日までの満の月数。
 * 誕生日の「日」が来ていなければその月は数えない。ただし今日が月末で、誕生日の日がその月にない（1/31 生まれの 2/28 など）ときは数える。
 */
export function monthsBetween(birth: string, today: string): number {
  const [y1, m1, d1] = parts(birth);
  const [y2, m2, d2] = parts(today);
  let n = (y2 - y1) * 12 + (m2 - m1);
  if (d2 < d1 && d2 !== daysInMonth(y2, m2)) n -= 1;
  return Math.max(0, n);
}

/** 3歳2か月 のような表記 */
export function ageText(months: number): string {
  const y = Math.floor(months / 12);
  const m = months % 12;
  if (y === 0) return `${m}か月`;
  return m ? `${y}歳${m}か月` : `${y}歳`;
}

/** 2026年12月1日（火） */
export function jaDate(s: string, withDow = true): string {
  const [y, m, d] = parts(s);
  const dow = '日月火水木金土'[new Date(y, m - 1, d).getDay()];
  return `${y}年${m}月${d}日${withDow ? `（${dow}）` : ''}`;
}

export const shortDate = (s: string) => {
  const [, m, d] = parts(s);
  return `${m}/${d}`;
};
