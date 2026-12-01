/**
 * 端末への保存（localStorage）。タイムカード・勤務のルール・給与の条件・有給の記録・入力の途中・設定。外部へは送らない。
 * 壊れた値や古い形でも落ちないように、読み込み時に 1 件ずつ直す。
 */
import { DEFAULTS } from './config.ts';
import { parseKind, type DayEntry } from './csv.ts';
import type { LeaveRecord, LeaveUnit } from './leave.ts';
import { DEFAULT_RATES, type Rates, type WageType } from './pay.ts';
import { isDate, type Rounding } from './time.ts';
import { DEFAULT_RULES, type DayKind, type Rules } from './work.ts';

export const STORE_KEY = 'hataraku:v1:data';
export const MAX_DAYS = 3700;
export const MAX_LEAVES = 1000;

export type Theme = 'auto' | 'light' | 'dark';

export type Wage = {
  type: WageType;
  salary: number;
  excluded: number;
  avgHours: number;
  annualHolidays: number;
  dailyHours: number;
  hourly: number;
  daily: number;
};

export type LeaveSettings = {
  hire: string;
  weekDays: number;
  weekHours: number;
  yearDays: number;
  dailyHours: number;
  priorUsed: number;
  records: LeaveRecord[];
};

export type Data = {
  version: 1;
  theme: Theme;
  /** 表示している月（YYYY-MM） */
  month: string;
  rules: Rules;
  rounding: Rounding;
  /** 日付 → その日の入力 */
  days: Record<string, DayEntry>;
  wage: Wage;
  rates: Rates;
  leave: LeaveSettings;
  checklist: Record<string, boolean>;
  forms: Record<string, Record<string, unknown>>;
};

export const newId = (p = 'r') => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export const thisMonth = (today: string) => today.slice(0, 7);

export function defaultData(today: string): Data {
  return {
    version: 1,
    theme: 'auto',
    month: thisMonth(today),
    rules: { ...DEFAULT_RULES, offDows: [...DEFAULT_RULES.offDows] },
    rounding: { mode: 'none', unit: 15 },
    days: {},
    wage: { type: 'monthly', salary: DEFAULTS.salary, excluded: DEFAULTS.excluded, avgHours: 0, annualHolidays: DEFAULTS.annualHolidays, dailyHours: DEFAULTS.dailyHours, hourly: DEFAULTS.hourly, daily: DEFAULTS.daily },
    rates: { ...DEFAULT_RATES },
    leave: { hire: '', weekDays: 5, weekHours: 40, yearDays: 0, dailyHours: 8, priorUsed: 0, records: [] },
    checklist: {},
    forms: {},
  };
}

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
const num = (v: unknown, max: number, def: number, digits = 2) => {
  const x = typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? Number(v) : NaN;
  if (!Number.isFinite(x) || x < 0) return def;
  const f = 10 ** digits;
  return Math.min(max, Math.round(x * f) / f);
};
const KINDS: DayKind[] = ['auto', 'work', 'off', 'legal'];
const UNITS: LeaveUnit[] = ['day', 'half', 'hour'];

export function fixEntry(v: unknown): DayEntry | null {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const e: DayEntry = {
    start: str(o.start, 12),
    end: str(o.end, 12),
    brk: str(o.brk, 60),
    kind: KINDS.includes(o.kind as DayKind) ? (o.kind as DayKind) : typeof o.kind === 'string' ? parseKind(o.kind) : 'auto',
    memo: str(o.memo, 60),
  };
  return e.start || e.end || e.brk || e.memo || e.kind !== 'auto' ? e : null;
}

export function fixLeave(v: unknown): LeaveRecord | null {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  if (!isDate(o.date)) return null;
  const unit = UNITS.includes(o.unit as LeaveUnit) ? (o.unit as LeaveUnit) : 'day';
  return { id: typeof o.id === 'string' && /^[\w-]{1,40}$/.test(o.id) ? o.id : newId('l'), date: o.date, unit, hours: unit === 'hour' ? num(o.hours, 24, 1, 2) || 1 : 0, memo: str(o.memo, 60) };
}

export function fixData(v: unknown, today: string): Data {
  const d = defaultData(today);
  if (!v || typeof v !== 'object') return d;
  const o = v as Record<string, unknown>;
  const r = (o.rules && typeof o.rules === 'object' ? o.rules : {}) as Record<string, unknown>;
  const rd = (o.rounding && typeof o.rounding === 'object' ? o.rounding : {}) as Record<string, unknown>;
  const w = (o.wage && typeof o.wage === 'object' ? o.wage : {}) as Record<string, unknown>;
  const rt = (o.rates && typeof o.rates === 'object' ? o.rates : {}) as Record<string, unknown>;
  const lv = (o.leave && typeof o.leave === 'object' ? o.leave : {}) as Record<string, unknown>;
  const days: Data['days'] = {};
  if (o.days && typeof o.days === 'object') {
    for (const [k, e] of Object.entries(o.days as object).slice(0, MAX_DAYS)) {
      if (!isDate(k)) continue;
      const fe = fixEntry(e);
      if (fe) days[k] = fe;
    }
  }
  const seen = new Set<string>();
  const records = (Array.isArray(lv.records) ? lv.records : [])
    .slice(0, MAX_LEAVES)
    .map(fixLeave)
    .filter((x): x is LeaveRecord => !!x)
    .map((x) => (seen.has(x.id) ? { ...x, id: newId('l') } : (seen.add(x.id), x)));
  const dowOk = (x: unknown) => typeof x === 'number' && Number.isInteger(x) && x >= 0 && x <= 6;
  const forms: Data['forms'] = {};
  if (o.forms && typeof o.forms === 'object') for (const [k, f] of Object.entries(o.forms as object)) if (f && typeof f === 'object' && !Array.isArray(f)) forms[k] = f as Record<string, unknown>;
  const checklist: Data['checklist'] = {};
  if (o.checklist && typeof o.checklist === 'object') for (const [k, c] of Object.entries(o.checklist as object)) if (c === true) checklist[k.slice(0, 30)] = true;
  return {
    version: 1,
    theme: o.theme === 'light' || o.theme === 'dark' ? o.theme : 'auto',
    month: typeof o.month === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(o.month) ? o.month : d.month,
    rules: {
      shotei: num(r.shotei, 24 * 60, d.rules.shotei, 0),
      weekStart: dowOk(r.weekStart) ? (r.weekStart as number) : d.rules.weekStart,
      legalDow: r.legalDow === -1 || dowOk(r.legalDow) ? (r.legalDow as number) : d.rules.legalDow,
      offDows: Array.isArray(r.offDows) ? [...new Set(r.offDows.filter(dowOk) as number[])] : d.rules.offDows,
    },
    rounding: {
      mode: rd.mode === 'daily' || rd.mode === 'month30' ? rd.mode : 'none',
      unit: [5, 10, 15, 30].includes(rd.unit as number) ? (rd.unit as Rounding['unit']) : 15,
    },
    days,
    wage: {
      type: w.type === 'hourly' || w.type === 'daily' ? w.type : 'monthly',
      salary: num(w.salary, 1e8, d.wage.salary, 0),
      excluded: num(w.excluded, 1e8, d.wage.excluded, 0),
      avgHours: num(w.avgHours, 744, 0),
      annualHolidays: num(w.annualHolidays, 365, d.wage.annualHolidays, 0),
      dailyHours: num(w.dailyHours, 24, d.wage.dailyHours),
      hourly: num(w.hourly, 1e6, d.wage.hourly),
      daily: num(w.daily, 1e7, d.wage.daily, 0),
    },
    rates: {
      ot: num(rt.ot, 300, d.rates.ot, 1),
      ot60: num(rt.ot60, 300, d.rates.ot60, 1),
      night: num(rt.night, 300, d.rates.night, 1),
      hol: num(rt.hol, 300, d.rates.hol, 1),
      inOT: num(rt.inOT, 300, d.rates.inOT, 1),
    },
    leave: {
      hire: isDate(lv.hire) ? lv.hire : '',
      weekDays: num(lv.weekDays, 7, d.leave.weekDays, 0),
      weekHours: num(lv.weekHours, 168, d.leave.weekHours, 1),
      yearDays: num(lv.yearDays, 366, 0, 0),
      dailyHours: num(lv.dailyHours, 24, d.leave.dailyHours),
      priorUsed: num(lv.priorUsed, 100, 0, 3),
      records,
    },
    checklist,
    forms,
  };
}

export function load(today: string): Data {
  try {
    return fixData(JSON.parse(localStorage.getItem(STORE_KEY) ?? 'null'), today);
  } catch {
    return defaultData(today);
  }
}
export function save(d: Data): boolean {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(d));
    return true;
  } catch {
    return false;
  }
}

/** JSON バックアップ（全部）。復元は fixData を通す */
export const backupJson = (d: Data) => JSON.stringify({ app: 'hataraku', exportedAt: new Date().toISOString(), data: d }, null, 2);
export function restoreJson(text: string, today: string): Data | null {
  try {
    const o = JSON.parse(text.replace(/^﻿/, '')) as Record<string, unknown>;
    const raw = o && typeof o === 'object' && 'data' in o ? o.data : o;
    if (!raw || typeof raw !== 'object' || (raw as Record<string, unknown>).version !== 1) return null;
    return fixData(raw, today);
  } catch {
    return null;
  }
}
