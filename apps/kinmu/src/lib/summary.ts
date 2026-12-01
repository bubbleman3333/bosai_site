import { lateNightHours, monthDays, workHours } from './calendar.ts';
import { requiredFor } from './sheet.ts';
import type { Sheet } from './types.ts';

export type MemberSummary = {
  memberId: string;
  name: string;
  workDays: number;
  offDays: number;
  hours: number;
  nights: number;
  weekendDays: number;
  /** パターン id → 回数 */
  byPattern: Record<string, number>;
  /** 深夜（22〜5 時）の時間 */
  lateHours: number;
  /** 人件費の目安（円）: 時給 × 実働 + 深夜割増（時給 × 0.25 × 深夜時間） */
  cost: number;
  maxRun: number;
};

export type DaySummary = {
  day: number;
  /** パターン id → 入っている人数 */
  count: Record<string, number>;
  /** パターン id → 必要人数 */
  need: Record<string, number>;
  /** パターン id → 過不足（+ は多い、- は足りない） */
  diff: Record<string, number>;
  /** 勤務している人の合計 */
  total: number;
  hours: number;
};

export const LATE_NIGHT_RATE = 0.25;

export function summarizeMembers(s: Sheet, withLatePremium = true): MemberSummary[] {
  const days = monthDays(s.year, s.month);
  const pm = new Map(s.patterns.map((p) => [p.id, p]));
  return s.members.map((m) => {
    const row = s.cells[m.id] ?? [];
    const r: MemberSummary = { memberId: m.id, name: m.name, workDays: 0, offDays: 0, hours: 0, nights: 0, weekendDays: 0, byPattern: {}, lateHours: 0, cost: 0, maxRun: 0 };
    let run = 0;
    days.forEach((d, i) => {
      const p = pm.get(row[i]);
      if (p) r.byPattern[p.id] = (r.byPattern[p.id] ?? 0) + 1;
      if (p && p.kind !== 'off') run++;
      else run = 0;
      r.maxRun = Math.max(r.maxRun, run);
      if (!p || p.kind === 'off') {
        r.offDays++;
        return;
      }
      if (p.kind === 'ake') return;
      r.workDays++;
      r.hours += workHours(p);
      r.lateHours += lateNightHours(p);
      if (p.kind === 'night') r.nights++;
      if (d.weekend) r.weekendDays++;
    });
    r.cost = Math.round(m.wage * r.hours + (withLatePremium ? m.wage * LATE_NIGHT_RATE * r.lateHours : 0));
    return r;
  });
}

export function summarizeDays(s: Sheet): DaySummary[] {
  const pm = new Map(s.patterns.map((p) => [p.id, p]));
  return monthDays(s.year, s.month).map((d, i) => {
    const count: Record<string, number> = {};
    let total = 0;
    let hours = 0;
    for (const m of s.members) {
      const p = pm.get(s.cells[m.id]?.[i]);
      if (!p) continue;
      count[p.id] = (count[p.id] ?? 0) + 1;
      if (p.kind === 'work' || p.kind === 'night') {
        total++;
        hours += workHours(p);
      }
    }
    const need = requiredFor(s, d.day, d.dow, !!d.holiday);
    const diff: Record<string, number> = {};
    for (const [pid, n] of Object.entries(need)) diff[pid] = (count[pid] ?? 0) - n;
    return { day: d.day, count, need, diff, total, hours };
  });
}

export type Totals = { workDays: number; hours: number; cost: number; short: number; over: number };

export function totals(s: Sheet, withLatePremium = true): Totals {
  const ms = summarizeMembers(s, withLatePremium);
  const ds = summarizeDays(s);
  let short = 0;
  let over = 0;
  for (const d of ds) for (const v of Object.values(d.diff)) v < 0 ? (short -= v) : (over += v);
  return {
    workDays: ms.reduce((a, b) => a + b.workDays, 0),
    hours: ms.reduce((a, b) => a + b.hours, 0),
    cost: ms.reduce((a, b) => a + b.cost, 0),
    short,
    over,
  };
}

export const yen = (n: number) => `${Math.round(n).toLocaleString('ja-JP')} 円`;
