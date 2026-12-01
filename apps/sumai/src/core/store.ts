/**
 * 端末への保存（localStorage）。保存した物件・入力の途中・設定。外部へは送らない。
 * 壊れた値や古い形でも落ちないように、読み込み時に 1 件ずつ直す。
 */
import { DEFAULTS } from './config.ts';
import { toM10, toYen, type Bukken, type ChukaiMode, type HiwariMethod } from './calc.ts';

export const STORE_KEY = 'sumai:v1:data';
export const MAX_BUKKEN = 30;

export type Theme = 'auto' | 'light' | 'dark';
export type Data = {
  version: 1;
  list: Bukken[];
  /** 入力中の物件（初期費用の画面） */
  draft: Bukken;
  /** 比較の住む年数 */
  years: number;
  theme: Theme;
  /** その他の画面の入力（自由な形。画面ごとに直す） */
  forms: Record<string, Record<string, unknown>>;
};

export const newId = () => `b${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export function emptyBukken(over: Partial<Bukken> = {}): Bukken {
  return {
    id: newId(),
    name: '',
    rent: 0,
    kanri: 0,
    shikiM10: DEFAULTS.shikiM10,
    reikinM10: DEFAULTS.reikinM10,
    chukai: 'max',
    chukaiYen: 0,
    mae: true,
    moveIn: '',
    hiwari: 'actual',
    hoshoPct: DEFAULTS.hoshoPct,
    hoshoYen: 0,
    hoshoRenew: DEFAULTS.hoshoRenew,
    kasai: DEFAULTS.kasai,
    kagi: DEFAULTS.kagi,
    shodoku: DEFAULTS.shodoku,
    other: 0,
    free: 0,
    koushinM10: DEFAULTS.koushinM10,
    cycleY: DEFAULTS.cycleY,
    jimu: DEFAULTS.jimu,
    memo: '',
    ...over,
  };
}

const CHUKAI: ChukaiMode[] = ['max', 'half', 'zero', 'yen'];
const HIWARI: HiwariMethod[] = ['actual', 'd30', 'y365'];
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');

/** どんな値からでも正しい形の物件にする */
export function fixBukken(v: unknown): Bukken {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const d = emptyBukken();
  const num = (k: keyof Bukken, max?: number) => (o[k] === undefined ? (d[k] as number) : toYen(o[k], max));
  const m10 = (k: keyof Bukken) => (typeof o[k] === 'number' ? Math.min(240, Math.max(0, Math.round(o[k] as number))) : (d[k] as number));
  return {
    id: typeof o.id === 'string' && /^[\w-]{1,40}$/.test(o.id) ? o.id : d.id,
    name: str(o.name, 60),
    rent: num('rent', 10_000_000),
    kanri: num('kanri', 10_000_000),
    shikiM10: m10('shikiM10'),
    reikinM10: m10('reikinM10'),
    chukai: CHUKAI.includes(o.chukai as ChukaiMode) ? (o.chukai as ChukaiMode) : d.chukai,
    chukaiYen: num('chukaiYen', 10_000_000),
    mae: typeof o.mae === 'boolean' ? o.mae : d.mae,
    moveIn: typeof o.moveIn === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(o.moveIn) ? o.moveIn : '',
    hiwari: HIWARI.includes(o.hiwari as HiwariMethod) ? (o.hiwari as HiwariMethod) : d.hiwari,
    hoshoPct: num('hoshoPct', 300),
    hoshoYen: num('hoshoYen', 10_000_000),
    hoshoRenew: num('hoshoRenew', 10_000_000),
    kasai: num('kasai', 10_000_000),
    kagi: num('kagi', 10_000_000),
    shodoku: num('shodoku', 10_000_000),
    other: num('other', 10_000_000),
    free: num('free', 24),
    koushinM10: m10('koushinM10'),
    cycleY: Math.min(10, Math.max(1, num('cycleY', 10) || 2)),
    jimu: num('jimu', 10_000_000),
    memo: str(o.memo, 200),
  };
}

export function defaultData(): Data {
  return { version: 1, list: [], draft: emptyBukken(), years: 4, theme: 'auto', forms: {} };
}

export function fixData(v: unknown): Data {
  const d = defaultData();
  if (!v || typeof v !== 'object') return d;
  const o = v as Record<string, unknown>;
  const seen = new Set<string>();
  const list = (Array.isArray(o.list) ? o.list : [])
    .slice(0, MAX_BUKKEN)
    .map(fixBukken)
    .map((b) => (seen.has(b.id) ? { ...b, id: newId() } : (seen.add(b.id), b)));
  const forms: Data['forms'] = {};
  if (o.forms && typeof o.forms === 'object') for (const [k, f] of Object.entries(o.forms as object)) if (f && typeof f === 'object' && !Array.isArray(f)) forms[k] = f as Record<string, unknown>;
  return {
    version: 1,
    list,
    draft: o.draft ? fixBukken(o.draft) : d.draft,
    years: Math.min(30, Math.max(1, toYen(o.years, 30) || 4)),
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

export { toM10 };
