/**
 * 端末への保存（localStorage）。車・給油の記録・メンテナンスの予定・入力の途中・設定。外部へは送らない。
 * 壊れた値や古い形でも落ちないように、読み込み時に 1 件ずつ直す。
 */
import { DEFAULTS } from './config.ts';
import type { PowerType } from './calc.ts';
import { normDate } from './csv.ts';
import type { Fill } from './fuel.ts';
import { isYm, type CarKind } from './tax.ts';

export const STORE_KEY = 'kuruma:v1:data';
export const MAX_CARS = 10;
export const MAX_FILLS = 3000;

export type Theme = 'auto' | 'light' | 'dark';

export type Maint = {
  /** 車検の満了日 */
  shaken: string;
  /** 次の法定点検（12 か月点検）の予定日 */
  tenken: string;
  /** 任意保険の満期日 */
  hoken: string;
  /** 次のタイヤ交換（履き替え）の予定日 */
  tire: string;
  /** 前回のオイル交換の日と走行距離、交換の目安 */
  oilDate: string;
  oilOdo: number;
  oilKm: number;
  oilMonths: number;
};

export type Car = {
  id: string;
  name: string;
  power: PowerType;
  kind: CarKind;
  /** 総排気量（cc） */
  cc: number;
  /** 初回新規登録（軽は最初の新規検査）の年月 YYYY-MM */
  firstReg: string;
  /** 車両重量（トン） */
  weight: number;
  fills: Fill[];
  maint: Maint;
};

export type Data = {
  version: 1;
  cars: Car[];
  carId: string;
  theme: Theme;
  /** 各画面の入力（自由な形。画面ごとに直す） */
  forms: Record<string, Record<string, unknown>>;
};

export const newId = (p = 'c') => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export const emptyMaint = (): Maint => ({ shaken: '', tenken: '', hoken: '', tire: '', oilDate: '', oilOdo: 0, oilKm: DEFAULTS.oilKm, oilMonths: DEFAULTS.oilMonths });

export function emptyCar(over: Partial<Car> = {}): Car {
  return { id: newId('c'), name: 'マイカー', power: 'gasoline', kind: 'futsu', cc: 1500, firstReg: '', weight: 1.2, fills: [], maint: emptyMaint(), ...over };
}

const POWERS: PowerType[] = ['gasoline', 'diesel', 'hybrid', 'ev'];
const KINDS: CarKind[] = ['futsu', 'kei', 'keiKamotsu'];
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
const n = (v: unknown, max: number, digits = 0) => {
  const x = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN;
  if (!Number.isFinite(x) || x < 0) return 0;
  const f = 10 ** digits;
  return Math.min(max, Math.round(x * f) / f);
};
const date = (v: unknown) => (typeof v === 'string' ? (normDate(v) ?? '') : '');
const id = (v: unknown, p: string) => (typeof v === 'string' && /^[\w-]{1,40}$/.test(v) ? v : newId(p));

export function fixFill(v: unknown): Fill | null {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const d = date(o.date);
  const liters = n(o.liters, 10000, 2);
  if (!d || !(liters > 0)) return null;
  return { id: id(o.id, 'f'), date: d, odo: n(o.odo, 9_999_999), liters, amount: n(o.amount, 10_000_000), full: o.full !== false, missed: o.missed === true, memo: str(o.memo, 100) };
}

export function fixCar(v: unknown): Car {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const d = emptyCar();
  const m = (o.maint && typeof o.maint === 'object' ? o.maint : {}) as Record<string, unknown>;
  const seen = new Set<string>();
  const fills = (Array.isArray(o.fills) ? o.fills : [])
    .slice(0, MAX_FILLS)
    .map(fixFill)
    .filter((f): f is Fill => !!f)
    .map((f) => (seen.has(f.id) ? { ...f, id: newId('f') } : (seen.add(f.id), f)));
  return {
    id: id(o.id, 'c'),
    name: str(o.name, 30) || d.name,
    power: POWERS.includes(o.power as PowerType) ? (o.power as PowerType) : d.power,
    kind: KINDS.includes(o.kind as CarKind) ? (o.kind as CarKind) : d.kind,
    cc: o.cc === undefined ? d.cc : n(o.cc, 10000),
    firstReg: isYm(o.firstReg) ? o.firstReg : '',
    weight: o.weight === undefined ? d.weight : n(o.weight, 10, 2),
    fills,
    maint: {
      shaken: date(m.shaken),
      tenken: date(m.tenken),
      hoken: date(m.hoken),
      tire: date(m.tire),
      oilDate: date(m.oilDate),
      oilOdo: n(m.oilOdo, 9_999_999),
      oilKm: m.oilKm === undefined ? DEFAULTS.oilKm : n(m.oilKm, 100000),
      oilMonths: m.oilMonths === undefined ? DEFAULTS.oilMonths : n(m.oilMonths, 60),
    },
  };
}

export function defaultData(): Data {
  const car = emptyCar();
  return { version: 1, cars: [car], carId: car.id, theme: 'auto', forms: {} };
}

export function fixData(v: unknown): Data {
  const d = defaultData();
  if (!v || typeof v !== 'object') return d;
  const o = v as Record<string, unknown>;
  const seen = new Set<string>();
  const cars = (Array.isArray(o.cars) ? o.cars : [])
    .slice(0, MAX_CARS)
    .map(fixCar)
    .map((c) => (seen.has(c.id) ? { ...c, id: newId('c') } : (seen.add(c.id), c)));
  if (!cars.length) cars.push(d.cars[0]);
  const forms: Data['forms'] = {};
  if (o.forms && typeof o.forms === 'object') for (const [k, f] of Object.entries(o.forms as object)) if (f && typeof f === 'object' && !Array.isArray(f)) forms[k] = f as Record<string, unknown>;
  return {
    version: 1,
    cars,
    carId: cars.some((c) => c.id === o.carId) ? (o.carId as string) : cars[0].id,
    theme: o.theme === 'light' || o.theme === 'dark' ? o.theme : 'auto',
    forms,
  };
}

export function load(): Data {
  try {
    return fixData(JSON.parse(localStorage.getItem(STORE_KEY) ?? 'null'));
  } catch {
    return defaultData();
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
export const backupJson = (d: Data) => JSON.stringify({ app: 'kuruma', exportedAt: new Date().toISOString(), data: d }, null, 2);
export function restoreJson(text: string): Data | null {
  try {
    const o = JSON.parse(text.replace(/^﻿/, '')) as Record<string, unknown>;
    const raw = o && typeof o === 'object' && 'data' in o ? o.data : o;
    if (!raw || typeof raw !== 'object' || !Array.isArray((raw as Record<string, unknown>).cars)) return null;
    return fixData(raw);
  } catch {
    return null;
  }
}
