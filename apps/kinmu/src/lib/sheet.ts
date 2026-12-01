import { daysInMonth } from './calendar.ts';
import { templateById } from './templates.ts';
import type { Member, Pattern, Sheet } from './types.ts';

let counter = 0;
/** 短い id（重複しにくければよい。乱数は表示や順番に影響しない） */
export function newId(prefix = 'x'): string {
  counter = (counter + 1) % 1e6;
  return `${prefix}${Date.now().toString(36)}${counter.toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
}

export function newMember(name: string, id = newId('m')): Member {
  return { id, name, wage: 0, minDays: 0, maxDays: 0, minHours: 0, maxHours: 0, allowed: [], note: '' };
}

export function createSheet(o: { year: number; month: number; template?: string; title?: string; sample?: boolean; id?: string }): Sheet {
  const t = templateById(o.template ?? 'simple');
  const members = (o.sample === false ? [] : t.sampleMembers).map((n, i) => newMember(n, `m${i + 1}`));
  const sheet: Sheet = {
    id: o.id ?? newId('s'),
    title: o.title ?? `${o.year}年${o.month}月 シフト表`,
    year: o.year,
    month: o.month,
    members,
    patterns: t.patterns.map((p) => ({ ...p })),
    cells: {},
    locks: {},
    wishes: {},
    requirements: Object.fromEntries(Object.entries(t.req).map(([k, v]) => [k, [...v]])),
    overrides: {},
    rules: { maxConsecutive: t.maxConsecutive, nightRest: true, restAfterAke: false, ngPairs: [], seed: 1, useHolidayColumn: true },
    note: '',
    updatedAt: 0,
  };
  return normalizeSheet(sheet);
}

const fit = <T>(arr: T[] | undefined, n: number, fill: T): T[] => {
  const a = Array.isArray(arr) ? arr.slice(0, n) : [];
  while (a.length < n) a.push(fill);
  return a;
};

/** 月の日数・メンバーに合わせて配列をそろえ、壊れた値を直す（読み込み時にも使う） */
export function normalizeSheet(s: Sheet): Sheet {
  const n = daysInMonth(s.year, s.month);
  const patternIds = new Set(s.patterns.map((p) => p.id));
  const cells: Sheet['cells'] = {};
  const locks: Sheet['locks'] = {};
  const wishes: Sheet['wishes'] = {};
  for (const m of s.members) {
    cells[m.id] = fit(s.cells?.[m.id], n, '').map((v) => (typeof v === 'string' && patternIds.has(v) ? v : ''));
    locks[m.id] = fit(s.locks?.[m.id], n, false).map((v) => v === true);
    wishes[m.id] = fit(s.wishes?.[m.id], n, '').map((v) => (v === 'off' || (typeof v === 'string' && patternIds.has(v)) ? v : ''));
    m.allowed = (m.allowed ?? []).filter((id) => patternIds.has(id));
  }
  const memberIds = new Set(s.members.map((m) => m.id));
  const requirements: Sheet['requirements'] = {};
  for (const p of s.patterns) {
    if (p.kind !== 'work' && p.kind !== 'night') continue;
    requirements[p.id] = fit(s.requirements?.[p.id], 8, 0).map((x) => Math.max(0, Math.min(99, Math.floor(Number(x) || 0))));
  }
  const overrides: Sheet['overrides'] = {};
  for (const [d, o] of Object.entries(s.overrides ?? {})) {
    const day = Number(d);
    if (day < 1 || day > n) continue;
    const v: Record<string, number> = {};
    for (const [pid, c] of Object.entries(o)) if (requirements[pid]) v[pid] = Math.max(0, Math.floor(Number(c) || 0));
    if (Object.keys(v).length) overrides[day] = v;
  }
  return {
    ...s,
    cells,
    locks,
    wishes,
    requirements,
    overrides,
    rules: {
      maxConsecutive: Math.max(0, Math.floor(s.rules?.maxConsecutive ?? 5)),
      nightRest: s.rules?.nightRest ?? true,
      restAfterAke: s.rules?.restAfterAke ?? false,
      ngPairs: (s.rules?.ngPairs ?? []).filter(([a, b]) => memberIds.has(a) && memberIds.has(b) && a !== b),
      seed: Math.floor(Number(s.rules?.seed) || 1),
      useHolidayColumn: s.rules?.useHolidayColumn ?? true,
    },
  };
}

export const patternMap = (s: Sheet) => new Map<string, Pattern>(s.patterns.map((p) => [p.id, p]));

/** 休みとして入れるパターン（kind が off の最初のもの） */
export const offPattern = (s: Sheet) => s.patterns.find((p) => p.kind === 'off');
export const akePattern = (s: Sheet) => s.patterns.find((p) => p.kind === 'ake');

/** その日の必要人数（パターン id → 人数）。上書き > 祝日列 > 曜日 */
export function requiredFor(s: Sheet, day: number, dow: number, holiday: boolean): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [pid, arr] of Object.entries(s.requirements)) {
    out[pid] = holiday && s.rules.useHolidayColumn ? arr[7] : arr[dow];
  }
  const o = s.overrides[day];
  if (o) for (const [pid, c] of Object.entries(o)) out[pid] = c;
  return out;
}

/** 年月を変える（日ごとの入力はその月の日数に合わせて消す） */
export function changeMonth(s: Sheet, year: number, month: number, keep = false): Sheet {
  const base: Sheet = { ...s, year, month, overrides: {} };
  if (!keep) {
    base.cells = {};
    base.locks = {};
    base.wishes = {};
  }
  return normalizeSheet(base);
}
