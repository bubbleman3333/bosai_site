import { holidayName } from './holidays.ts';
import type { Pattern } from './types.ts';

export type DayInfo = {
  /** 1 始まり */
  day: number;
  /** 0=日 … 6=土 */
  dow: number;
  holiday: string | null;
  /** 土日祝 */
  weekend: boolean;
};

export const daysInMonth = (y: number, m: number) => new Date(y, m, 0).getDate();

export function monthDays(y: number, m: number): DayInfo[] {
  const n = daysInMonth(y, m);
  const out: DayInfo[] = [];
  for (let d = 1; d <= n; d++) {
    const dow = new Date(y, m - 1, d).getDay();
    const holiday = holidayName(y, m, d);
    out.push({ day: d, dow, holiday, weekend: dow === 0 || dow === 6 || !!holiday });
  }
  return out;
}

/** 月をずらす */
export function addMonth(y: number, m: number, delta: number): { year: number; month: number } {
  const t = y * 12 + (m - 1) + delta;
  return { year: Math.floor(t / 12), month: (t % 12) + 1 };
}

/** 週間表示の区切り（月曜はじまり）。各週の [開始日, 終了日] */
export function weeksOfMonth(y: number, m: number): [number, number][] {
  const days = monthDays(y, m);
  const out: [number, number][] = [];
  let start = 1;
  for (const d of days) {
    if (d.dow === 0 || d.day === days.length) {
      out.push([start, d.day]);
      start = d.day + 1;
    }
  }
  return out;
}

export const toMin = (hhmm: string): number => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return 0;
  return Math.min(48 * 60, Number(m[1]) * 60 + Number(m[2]));
};

/** 拘束時間（分）。終了が開始以前なら翌日にまたぐ */
export function spanMin(p: Pick<Pattern, 'start' | 'end'>): number {
  const s = toMin(p.start);
  let e = toMin(p.end);
  if (e <= s) e += 24 * 60;
  return e - s;
}

/** 実働時間（時間、小数）。休み・明けは 0 */
export function workHours(p: Pattern): number {
  if (p.kind === 'off' || p.kind === 'ake') return 0;
  if (!p.start || !p.end) return 0;
  return Math.max(0, spanMin(p) - (p.breakMin || 0)) / 60;
}

/**
 * 深夜（22:00〜翌 5:00）にかかる時間（時間、小数）。人件費の目安の割増に使う。
 * 休憩の位置はわからないので、休憩は深夜以外から引いたものとして扱う（目安）。
 */
export function lateNightHours(p: Pattern): number {
  if (p.kind === 'off' || p.kind === 'ake' || !p.start || !p.end) return 0;
  const s = toMin(p.start);
  const e = s + spanMin(p);
  let late = 0;
  for (const base of [0, 24 * 60]) {
    const a = base - 2 * 60; // 前日 22:00
    const b = base + 5 * 60;
    late += Math.max(0, Math.min(e, b) - Math.max(s, a));
  }
  // 翌日 22:00〜
  late += Math.max(0, Math.min(e, 48 * 60) - Math.max(s, 46 * 60));
  const total = spanMin(p);
  const work = Math.max(0, total - (p.breakMin || 0));
  return Math.min(late, work) / 60;
}

export const isWork = (p: Pattern | undefined) => !!p && (p.kind === 'work' || p.kind === 'night');

export const fmtHours = (h: number) => (Math.round(h * 10) / 10).toString();
