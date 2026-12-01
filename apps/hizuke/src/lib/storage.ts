/**
 * 設定と計算履歴の保存（localStorage）。読み書きに失敗しても動くようにする。
 */
import type { ToolId } from '../meta.ts';

export type Theme = 'system' | 'light' | 'dark';
export type FontSize = 's' | 'm' | 'l' | 'xl';
export type Settings = { theme: Theme; fontSize: FontSize; weekStartMonday: boolean };
export type HistoryItem = { id: string; tool: ToolId; params: Record<string, string>; summary: string; at: number };

const SETTINGS_KEY = 'hizuke:v1:settings';
const HISTORY_KEY = 'hizuke:v1:history';
export const HISTORY_LIMIT = 30;

export const DEFAULT_SETTINGS: Settings = { theme: 'system', fontSize: 'm', weekStartMonday: false };

function read<T>(key: string): T | null {
  try {
    const v = localStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, v: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {
    /* 保存できなくても計算は続ける */
  }
}

export function loadSettings(): Settings {
  const s = read<Partial<Settings>>(SETTINGS_KEY) ?? {};
  return {
    theme: s.theme === 'light' || s.theme === 'dark' ? s.theme : 'system',
    fontSize: s.fontSize && ['s', 'm', 'l', 'xl'].includes(s.fontSize) ? s.fontSize : 'm',
    weekStartMonday: s.weekStartMonday === true,
  };
}

export const saveSettings = (s: Settings) => write(SETTINGS_KEY, s);

export function loadHistory(): HistoryItem[] {
  const h = read<HistoryItem[]>(HISTORY_KEY);
  return Array.isArray(h) ? h.filter((x) => x && typeof x.summary === 'string' && typeof x.tool === 'string' && x.params).slice(0, HISTORY_LIMIT) : [];
}

export const saveHistory = (h: HistoryItem[]) => write(HISTORY_KEY, h.slice(0, HISTORY_LIMIT));

/** 先頭に追加（同じ内容は先頭に移す） */
export function pushHistory(list: HistoryItem[], item: Omit<HistoryItem, 'id' | 'at'>, now = Date.now()): HistoryItem[] {
  const key = (x: { tool: string; params: Record<string, string> }) => x.tool + JSON.stringify(Object.entries(x.params).sort());
  const k = key(item);
  const rest = list.filter((x) => key(x) !== k);
  return [{ ...item, id: `${now.toString(36)}${Math.random().toString(36).slice(2, 6)}`, at: now }, ...rest].slice(0, HISTORY_LIMIT);
}

/** URL の ? 以降 ⇔ ツールと条件 */
export function toQuery(tool: ToolId, params: Record<string, string>): string {
  const q = new URLSearchParams();
  q.set('t', tool);
  for (const [k, v] of Object.entries(params)) if (v !== '' && v !== undefined) q.set(k, v);
  return q.toString();
}

export function fromQuery(search: string): { tool: string | null; params: Record<string, string> } {
  const q = new URLSearchParams(search);
  const params: Record<string, string> = {};
  for (const [k, v] of q) if (k !== 't') params[k] = v.slice(0, 500);
  return { tool: q.get('t'), params };
}

/* ---- 前回の入力（ツールごと）。URL に条件が無いときだけ復元する ---- */
const INPUTS_KEY = 'hizuke:v1:inputs';
const INPUT_MAX_CHARS = 500;

export type SavedInputs = Record<string, Record<string, string>>;

/** 保存値を読み取る。壊れた値・文字列でない値は捨てる */
export function parseInputs(raw: unknown): SavedInputs {
  const out: SavedInputs = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [tool, params] of Object.entries(raw as Record<string, unknown>)) {
    if (!params || typeof params !== 'object' || Array.isArray(params)) continue;
    const p: Record<string, string> = {};
    for (const [k, v] of Object.entries(params as Record<string, unknown>)) if (typeof v === 'string') p[k] = v.slice(0, INPUT_MAX_CHARS);
    out[tool] = p;
  }
  return out;
}

export const loadInputs = (): SavedInputs => parseInputs(read<unknown>(INPUTS_KEY));

/** 既定値に、保存してあった値を重ねる（既定値に無い項目は使わない） */
export function restoreParams(defaults: Record<string, string>, saved: Record<string, string> | undefined): Record<string, string> {
  if (!saved) return defaults;
  const out = { ...defaults };
  for (const k of Object.keys(defaults)) if (typeof saved[k] === 'string') out[k] = saved[k];
  return out;
}

/** そのツールの入力を保存する。既定値と同じなら（リセットしたときなど）保存値を消す */
export function rememberInputs(tool: string, params: Record<string, string>, defaults: Record<string, string>) {
  const all = loadInputs();
  const same = Object.keys({ ...defaults, ...params }).every((k) => (params[k] ?? '') === (defaults[k] ?? ''));
  if (same) delete all[tool];
  else all[tool] = params;
  write(INPUTS_KEY, all);
}
