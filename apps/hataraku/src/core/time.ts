/**
 * 時刻・時間の読み取りと表示。時刻はその日の 0:00 からの分（0〜2879。翌日は 1440 以上）で扱う。
 * 全角数字・「9時30分」・「0930」・「25:00」（翌 1:00）も読む。
 */

const toHalf = (s: string) =>
  s
    .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[：﹕]/g, ':')
    .replace(/[．。]/g, '.')
    .replace(/[〜～ー－―‐−]/g, '-')
    .replace(/[，、]/g, ',')
    .replace(/　/g, ' ')
    .trim();

export const normalize = toHalf;

/** 時刻（9:00・09:00・900・0930・9時30分・9・25:00）を分に。読めなければ null。48:00 未満まで */
export function parseTime(raw: string | undefined | null): number | null {
  if (raw == null) return null;
  const s = toHalf(String(raw)).replace(/\s/g, '');
  if (!s) return null;
  let h: number;
  let m: number;
  let r: RegExpExecArray | null;
  if ((r = /^(\d{1,2}):(\d{1,2})(?::\d{1,2})?$/.exec(s))) {
    h = Number(r[1]);
    m = Number(r[2]);
  } else if ((r = /^(\d{1,2})時(?:(\d{1,2})分?)?$/.exec(s))) {
    h = Number(r[1]);
    m = Number(r[2] ?? 0);
  } else if ((r = /^(\d{3,4})$/.exec(s))) {
    const v = r[1].padStart(4, '0');
    h = Number(v.slice(0, 2));
    m = Number(v.slice(2));
  } else if ((r = /^(\d{1,2})$/.exec(s))) {
    h = Number(r[1]);
    m = 0;
  } else return null;
  if (m > 59 || h > 47) return null;
  return h * 60 + m;
}

/** 時間の長さ（60・60分・1:00・1時間・1時間30分・1.5h・1.5時間）を分に。読めなければ null */
export function parseDuration(raw: string | undefined | null): number | null {
  if (raw == null) return null;
  const s = toHalf(String(raw)).replace(/\s/g, '').toLowerCase();
  if (!s) return null;
  let r: RegExpExecArray | null;
  if ((r = /^(\d{1,3})(?:分|m|min)?$/.exec(s))) return Number(r[1]);
  if ((r = /^(\d{1,2}):(\d{2})$/.exec(s))) return Number(r[2]) > 59 ? null : Number(r[1]) * 60 + Number(r[2]);
  if ((r = /^(\d{1,2})(?:時間|h)(?:(\d{1,2})分?)?$/.exec(s))) return Number(r[1]) * 60 + Number(r[2] ?? 0);
  if ((r = /^(\d{1,2}\.\d{1,2})(?:時間|h)$/.exec(s))) return Math.round(Number(r[1]) * 60);
  return null;
}

/** 分 → 「8:30」（24 時以降もそのまま 25:00） */
export function fmtClock(min: number): string {
  const h = Math.floor(min / 60);
  return `${h}:${String(min % 60).padStart(2, '0')}`;
}

/** 分 → 「8:30」形式の時間（マイナスは −）。空のときは 0:00 */
export function fmtHM(min: number): string {
  const neg = min < 0;
  const a = Math.abs(Math.round(min));
  return `${neg ? '−' : ''}${Math.floor(a / 60)}:${String(a % 60).padStart(2, '0')}`;
}

/** 分 → 「8 時間 30 分」 */
export function fmtJa(min: number): string {
  const a = Math.abs(Math.round(min));
  const h = Math.floor(a / 60);
  const m = a % 60;
  const body = h && m ? `${h} 時間 ${m} 分` : h ? `${h} 時間` : `${m} 分`;
  return min < 0 ? `−${body}` : body;
}

/** 分 → 時間（小数第 2 位まで。8.5） */
export const toHours = (min: number) => Math.round((min / 60) * 100) / 100;

export type Rounding = { mode: 'none' | 'daily' | 'month30'; unit: 5 | 10 | 15 | 30 };

/** 出勤は単位の切り上げ、退勤は単位の切り捨て（働いた人に不利になる向き。注意書きを出す） */
export const roundStartUp = (min: number, unit: number) => Math.ceil(min / unit) * unit;
export const roundEndDown = (min: number, unit: number) => Math.floor(min / unit) * unit;

/**
 * 1 か月の合計の端数処理（30 分未満を切り捨て、30 分以上を 1 時間に切り上げ）。
 * 時間外・休日・深夜の 1 か月の合計について、一般にこの方法は認められているとされる
 */
export function roundMonth30(min: number): number {
  const h = Math.floor(min / 60);
  return (min % 60 >= 30 ? h + 1 : h) * 60;
}

/** 深夜（22:00〜翌 5:00）か。分は 0:00 からの通し */
export const isNight = (m: number) => {
  const x = ((m % 1440) + 1440) % 1440;
  return x >= 22 * 60 || x < 5 * 60;
};

// ---- 日付（YYYY-MM-DD。タイムゾーンに左右されないよう UTC で計算） ----

export function isDate(s: unknown): s is string {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}
const ymdUTC = (t: Date) => `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}-${String(t.getUTCDate()).padStart(2, '0')}`;
const parseUTC = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};
export const addDays = (s: string, n: number) => {
  const t = parseUTC(s);
  t.setUTCDate(t.getUTCDate() + n);
  return ymdUTC(t);
};
/** 月を足す。月末を超えるときはその月の末日（8/31 + 6 か月 → 2/28 または 2/29） */
export function addMonths(s: string, n: number): string {
  const [y, m, d] = s.split('-').map(Number);
  const total = y * 12 + (m - 1) + n;
  const ny = Math.floor(total / 12);
  const nm = total % 12;
  const last = new Date(Date.UTC(ny, nm + 1, 0)).getUTCDate();
  return ymdUTC(new Date(Date.UTC(ny, nm, Math.min(d, last))));
}
export const dow = (s: string) => parseUTC(s).getUTCDay();
export const daysBetween = (a: string, b: string) => Math.round((parseUTC(b).getTime() - parseUTC(a).getTime()) / 86400000);
export const daysInMonth = (ym: string) => {
  const [y, m] = ym.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
};
export const monthDates = (ym: string) => Array.from({ length: daysInMonth(ym) }, (_, i) => `${ym}-${String(i + 1).padStart(2, '0')}`);
export const isLeapYear = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
export const WEEK_JA = ['日', '月', '火', '水', '木', '金', '土'];
export const fmtDateJa = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return `${y}年${m}月${d}日（${WEEK_JA[dow(s)]}）`;
};
export const fmtMD = (s: string) => {
  const [, m, d] = s.split('-').map(Number);
  return `${m}/${d}（${WEEK_JA[dow(s)]}）`;
};

/** 日付の読み取り（2026-12-01・2026/12/1・2026年12月1日・12/1（年は補う）） */
export function parseDate(raw: string, year?: number): string | null {
  const s = toHalf(raw).replace(/\s/g, '').replace(/\([^)]*\)|（[^）]*）/g, '');
  let r = /^(\d{4})[-/.年](\d{1,2})[-/.月](\d{1,2})日?$/.exec(s);
  let y: number, m: number, d: number;
  if (r) [y, m, d] = [Number(r[1]), Number(r[2]), Number(r[3])];
  else if (year && (r = /^(\d{1,2})[-/.月](\d{1,2})日?$/.exec(s))) [y, m, d] = [year, Number(r[1]), Number(r[2])];
  else return null;
  const out = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  return isDate(out) ? out : null;
}
