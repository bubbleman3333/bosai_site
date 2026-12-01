/**
 * 予定・記念日・ゴミの日などの繰り返しの規則と、その日に当たるかの判定。ICS（iCalendar）の書き出し。
 * DOM に触れない純粋な関数だけ。
 */
import { daysInMonth, fromISO, fromSerial, toISO, toSerial, weekday } from './date.ts';
import { isHoliday } from './holidays.ts';

export type Rule =
  | { kind: 'once'; date: string }
  | { kind: 'yearly'; month: number; day: number }
  | { kind: 'weekly'; weekdays: number[] }
  /** 第 n ○曜日（nths: 1〜5、-1 は最終） */
  | { kind: 'nth'; nths: number[]; weekday: number }
  | { kind: 'monthly'; day: number }
  | { kind: 'monthEnd' };

export type CalEvent = {
  id: string;
  title: string;
  rule: Rule;
  /** 家族・分類の番号（MEMBERS の添字） */
  member: number;
  /** 祝日・休日には入れない（ゴミの収集など） */
  skipHolidays?: boolean;
};

export type Member = { name: string; color: string };

export const DEFAULT_MEMBERS: Member[] = [
  { name: '家族', color: '#2f6f4f' },
  { name: 'わたし', color: '#c2410c' },
  { name: 'パートナー', color: '#1d4ed8' },
  { name: '子ども', color: '#a21caf' },
  { name: 'ゴミ', color: '#4d7c0f' },
  { name: '学校', color: '#b45309' },
];

export const WD = ['日', '月', '火', '水', '木', '金', '土'] as const;
const BYDAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

/** その月の第 n ○曜日（無ければ null）。n = -1 は最終 */
export function nthWeekdayOf(y: number, m: number, n: number, wd: number): number | null {
  if (n === -1) {
    const last = toSerial(y, m, daysInMonth(y, m));
    return last - ((weekday(last) - wd + 7) % 7);
  }
  const first = toSerial(y, m, 1);
  const s = first + ((wd - weekday(first) + 7) % 7) + (n - 1) * 7;
  return fromSerial(s).m === m ? s : null;
}

/** 規則だけで見て、その日に当たるか */
export function ruleMatches(r: Rule, serial: number): boolean {
  const { y, m, d } = fromSerial(serial);
  switch (r.kind) {
    case 'once':
      return fromISO(r.date) === serial;
    case 'yearly':
      // 2/29 の記念日は平年は 2/28 に表示
      if (r.month === 2 && r.day === 29 && daysInMonth(y, 2) === 28) return m === 2 && d === 28;
      return m === r.month && d === r.day;
    case 'weekly':
      return r.weekdays.includes(weekday(serial));
    case 'nth': {
      if (weekday(serial) !== r.weekday) return false;
      const n = Math.floor((d - 1) / 7) + 1;
      const isLast = d + 7 > daysInMonth(y, m);
      return r.nths.includes(n) || (isLast && r.nths.includes(-1));
    }
    case 'monthly':
      return d === r.day;
    case 'monthEnd':
      return d === daysInMonth(y, m);
  }
}

export function occursOn(e: CalEvent, serial: number): boolean {
  if (!ruleMatches(e.rule, serial)) return false;
  if (e.skipHolidays && isHoliday(serial)) return false;
  return true;
}

export function eventsOn(events: CalEvent[], serial: number): CalEvent[] {
  return events.filter((e) => e.title.trim() && occursOn(e, serial));
}

/** 範囲内の日付（serial）の一覧 */
export function occurrences(e: CalEvent, from: number, to: number): number[] {
  const out: number[] = [];
  for (let s = from; s <= to; s++) if (occursOn(e, s)) out.push(s);
  return out;
}

export function ruleLabel(r: Rule): string {
  switch (r.kind) {
    case 'once': {
      const s = fromISO(r.date);
      if (s === null) return '日付未設定';
      const { y, m, d } = fromSerial(s);
      return `${y}年${m}月${d}日（${WD[weekday(s)]}）`;
    }
    case 'yearly':
      return `毎年 ${r.month}月${r.day}日`;
    case 'weekly':
      return r.weekdays.length ? `毎週 ${[...r.weekdays].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((w) => WD[w]).join('・')}曜` : '曜日未設定';
    case 'nth':
      return `毎月 ${r.nths.length ? [...r.nths].sort((a, b) => (a === -1 ? 9 : a) - (b === -1 ? 9 : b)).map((n) => (n === -1 ? '最終' : `第${n}`)).join('・') : '（未設定）'} ${WD[r.weekday]}曜`;
    case 'monthly':
      return `毎月 ${r.day}日`;
    case 'monthEnd':
      return '毎月 月末';
  }
}

/* ---------- ICS ---------- */

export function escapeText(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

/** 75 オクテットごとに折り返す（UTF-8 の文字の途中では切らない） */
export function foldLine(line: string): string {
  const enc = new TextEncoder();
  const out: string[] = [];
  let cur = '';
  let bytes = 0;
  for (const ch of line) {
    const b = enc.encode(ch).length;
    const limit = out.length === 0 ? 75 : 74;
    if (bytes + b > limit) {
      out.push(cur);
      cur = '';
      bytes = 0;
    }
    cur += ch;
    bytes += b;
  }
  out.push(cur);
  return out.join('\r\n ');
}

const ymd = (s: number) => toISO(s).replace(/-/g, '');

function rrule(r: Rule, until: number): string | null {
  const u = `;UNTIL=${ymd(until)}`;
  switch (r.kind) {
    case 'once':
      return null;
    case 'yearly':
      return `FREQ=YEARLY${u}`;
    case 'weekly':
      return `FREQ=WEEKLY;BYDAY=${r.weekdays.map((w) => BYDAY[w]).join(',')}${u}`;
    case 'nth':
      return `FREQ=MONTHLY;BYDAY=${r.nths.map((n) => `${n}${BYDAY[r.weekday]}`).join(',')}${u}`;
    case 'monthly':
      return `FREQ=MONTHLY;BYMONTHDAY=${r.day}${u}`;
    case 'monthEnd':
      return `FREQ=MONTHLY;BYMONTHDAY=-1${u}`;
  }
}

/**
 * 入れた予定を .ics にする（終日の予定）。繰り返しは RRULE（期間の終わりまで）。祝日を除く予定は EXDATE で除く。
 * 期間内に 1 回も当たらない予定は入れない。
 */
export function buildIcs(events: CalEvent[], from: number, to: number, members: Member[], now: Date = new Date()): string {
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Koyomi//JA', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Koyomi'];
  for (const e of events) {
    if (!e.title.trim()) continue;
    const hits = occurrences(e, from, to);
    if (!hits.length) continue;
    const first = hits[0];
    lines.push('BEGIN:VEVENT', `UID:${e.id}-${ymd(from)}@koyomi`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${ymd(first)}`, `DTEND;VALUE=DATE:${ymd(first + 1)}`, `SUMMARY:${escapeText(e.title.trim())}`, 'TRANSP:TRANSPARENT');
    const rr = rrule(e.rule, to);
    if (rr) {
      lines.push(`RRULE:${rr}`);
      if (e.skipHolidays) {
        const ex: number[] = [];
        for (let s = first; s <= to; s++) if (ruleMatches(e.rule, s) && isHoliday(s)) ex.push(s);
        if (ex.length) lines.push(`EXDATE;VALUE=DATE:${ex.map(ymd).join(',')}`);
      }
    }
    const who = members[e.member]?.name;
    if (who) lines.push(`CATEGORIES:${escapeText(who)}`);
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.map(foldLine).join('\r\n') + '\r\n';
}

export const newId = () => Math.random().toString(36).slice(2, 10);
