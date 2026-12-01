/**
 * 端末への保存（localStorage だけ。サーバーには送らない）。キーは noshi:v1:*。
 * 場面と金額・書き方の設定・のし紙の入力・お返しの一覧・記録帳・画面の色。
 */
import type { Religion } from '../data/scenes.ts';
import type { Jitai } from './daiji.ts';
import type { KirokuEntry } from './kiroku.ts';
import { RATES, type OkaeshiRow, type OkaeshiType } from './okaeshi.ts';
import type { PaperId } from './noshigami.ts';

export const KEYS = {
  state: 'noshi:v1:state',
  noshi: 'noshi:v1:noshigami',
  okaeshi: 'noshi:v1:okaeshi',
  kiroku: 'noshi:v1:kiroku',
  settings: 'noshi:v1:settings',
  theme: 'noshi:theme',
} as const;

export const MAX_ROWS = 500;
const S = 200;

/** 場面・関係・軸・金額・宗教・大字の設定・袋に書く名前と住所 */
export type State = {
  scene: string;
  relation: string;
  axis: number;
  amount: string;
  religion: Religion;
  jitai: Jitai;
  nari: boolean;
  full: boolean;
  omote: string;
  name: string;
  zip: string;
  address: string;
  /** お返しの種類と日付 */
  okType: OkaeshiType;
  okDate: string;
};
export type NoshiState = { preset: string; omote: string; names: string[]; company: string; paper: PaperId; color: string; musubi: string; noshi: boolean; usuzumi: boolean };
export type Settings = { theme: 'auto' | 'light' | 'dark' };

export function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function write(key: string, v: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(v));
    return true;
  } catch {
    return false;
  }
}

const isStr = (x: unknown): x is string => typeof x === 'string';
const str = (x: unknown, d = '') => (isStr(x) ? x.slice(0, S) : d);
const num = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) && x >= 0 && x <= 999_999_999 ? Math.round(x) : 0);
const bool = (x: unknown, d = false) => (typeof x === 'boolean' ? x : d);
const one = <T extends string>(x: unknown, list: readonly T[], d: T): T => (list.includes(x as T) ? (x as T) : d);

export function loadState(): Partial<State> {
  const v = read<Record<string, unknown>>(KEYS.state, {});
  if (!v || typeof v !== 'object') return {};
  const out: Partial<State> = {};
  if (isStr(v.scene)) out.scene = v.scene;
  if (isStr(v.relation)) out.relation = v.relation;
  if (typeof v.axis === 'number') out.axis = Math.max(0, Math.floor(v.axis));
  if (isStr(v.amount)) out.amount = v.amount.slice(0, 20);
  out.religion = one(v.religion, ['unknown', 'bukkyou', 'shinshuu', 'shintou', 'catholic', 'protestant'] as const, 'unknown');
  out.jitai = one(v.jitai, ['kyuu', 'shin'] as const, 'kyuu');
  out.nari = bool(v.nari, true);
  out.full = bool(v.full, false);
  out.omote = str(v.omote);
  out.name = str(v.name);
  out.zip = str(v.zip);
  out.address = str(v.address);
  out.okType = one<OkaeshiType>(v.okType, ['uchiiwai', 'koudengaeshi', 'kaiki'], 'uchiiwai');
  out.okDate = /^\d{4}-\d{2}-\d{2}$/.test(str(v.okDate)) ? str(v.okDate) : '';
  return out;
}

export function loadNoshi(): Partial<NoshiState> {
  const v = read<Record<string, unknown>>(KEYS.noshi, {});
  if (!v || typeof v !== 'object') return {};
  return {
    preset: str(v.preset) || undefined,
    omote: isStr(v.omote) ? v.omote.slice(0, 20) : undefined,
    names: Array.isArray(v.names) ? v.names.filter(isStr).slice(0, 8).map((s) => s.slice(0, 20)) : undefined,
    company: isStr(v.company) ? v.company.slice(0, 30) : undefined,
    paper: one(v.paper, ['A4', 'B5', 'A3', 'tanzaku'] as const, 'A4'),
    color: str(v.color) || undefined,
    musubi: str(v.musubi) || undefined,
    noshi: typeof v.noshi === 'boolean' ? v.noshi : undefined,
    usuzumi: bool(v.usuzumi, false),
  };
}

const RATE_V = RATES.map((r) => r.v);
export function loadOkaeshi(): OkaeshiRow[] {
  const v = read<unknown>(KEYS.okaeshi, []);
  if (!Array.isArray(v)) return [];
  return v
    .filter((r): r is Record<string, unknown> => !!r && typeof r === 'object' && isStr((r as { id?: unknown }).id))
    .slice(0, MAX_ROWS)
    .map((r) => ({
      id: str(r.id),
      type: one<OkaeshiType>(r.type, ['uchiiwai', 'koudengaeshi', 'kaiki'], 'uchiiwai'),
      name: str(r.name),
      relation: str(r.relation),
      amount: num(r.amount),
      rate: one(r.rate, RATE_V, '1/2'),
      item: str(r.item),
      done: bool(r.done),
    }));
}

export function loadKiroku(): KirokuEntry[] {
  const v = read<unknown>(KEYS.kiroku, []);
  if (!Array.isArray(v)) return [];
  return v
    .filter((r): r is Record<string, unknown> => !!r && typeof r === 'object' && isStr((r as { id?: unknown }).id))
    .slice(0, MAX_ROWS)
    .map((r) => ({
      id: str(r.id),
      date: /^\d{4}-\d{2}-\d{2}$/.test(str(r.date)) ? str(r.date) : '',
      dir: one(r.dir, ['got', 'gave'] as const, 'gave'),
      person: str(r.person),
      scene: str(r.scene, 'other'),
      amount: num(r.amount),
      memo: str(r.memo),
      at: typeof r.at === 'number' ? r.at : 0,
    }));
}

export function loadSettings(): Settings {
  const v = read<Partial<Settings>>(KEYS.settings, {});
  return { theme: v.theme === 'light' || v.theme === 'dark' ? v.theme : 'auto' };
}

export function saveSettings(s: Settings) {
  write(KEYS.settings, s);
  try {
    if (s.theme === 'auto') localStorage.removeItem(KEYS.theme);
    else localStorage.setItem(KEYS.theme, s.theme);
  } catch {
    /* 保存できなくても動かす */
  }
}

export function clearAll() {
  try {
    for (const k of Object.values(KEYS)) localStorage.removeItem(k);
  } catch {
    /* noop */
  }
}

export const newId = (now = Date.now()) => `${now.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
