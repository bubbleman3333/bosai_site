/**
 * 設定と計算履歴の保存（localStorage）と、URL の ? 以降 ⇔ 条件。読み書きに失敗しても計算は続ける。
 */
import type { ToolId } from '../meta.ts';

export type Theme = 'system' | 'light' | 'dark';
export type FontSize = 's' | 'm' | 'l' | 'xl';
export type Settings = { theme: Theme; fontSize: FontSize; calcKeys: boolean };
export type HistoryItem = { id: string; tool: ToolId; params: Record<string, string>; summary: string; at: number };

export const SETTINGS_KEY = 'sanyo:v1:settings';
const HISTORY_KEY = 'sanyo:v1:history';
export const HISTORY_LIMIT = 40;

export const DEFAULT_SETTINGS: Settings = { theme: 'system', fontSize: 'm', calcKeys: true };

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
    calcKeys: s.calcKeys !== false,
  };
}

export const saveSettings = (s: Settings) => write(SETTINGS_KEY, s);

export function loadHistory(): HistoryItem[] {
  const h = read<HistoryItem[]>(HISTORY_KEY);
  return Array.isArray(h) ? h.filter((x) => x && typeof x.summary === 'string' && typeof x.tool === 'string' && x.params && typeof x.params === 'object').slice(0, HISTORY_LIMIT) : [];
}

export const saveHistory = (h: HistoryItem[]) => write(HISTORY_KEY, h.slice(0, HISTORY_LIMIT));

/** 先頭に追加（同じ条件は先頭に移す） */
export function pushHistory(list: HistoryItem[], item: Omit<HistoryItem, 'id' | 'at'>, now = Date.now()): HistoryItem[] {
  const key = (x: { tool: string; params: Record<string, string> }) => x.tool + JSON.stringify(Object.entries(x.params).sort());
  const k = key(item);
  const rest = list.filter((x) => key(x) !== k);
  return [{ ...item, id: `${now.toString(36)}${Math.random().toString(36).slice(2, 6)}`, at: now }, ...rest].slice(0, HISTORY_LIMIT);
}

/** URL の ? 以降 ⇔ ツールと条件（既定値と同じものは省いて短くする） */
export function toQuery(tool: ToolId, params: Record<string, string>, defaults: Record<string, string> = {}): string {
  const q = new URLSearchParams();
  q.set('t', tool);
  for (const [k, v] of Object.entries(params)) if (v !== '' && v !== undefined && v !== defaults[k]) q.set(k, v);
  return q.toString();
}

export function fromQuery(search: string): { tool: string | null; params: Record<string, string> } {
  const q = new URLSearchParams(search);
  const params: Record<string, string> = {};
  for (const [k, v] of q) if (k !== 't' && /^[a-z0-9]{1,12}$/.test(k)) params[k] = v.slice(0, 2000);
  return { tool: q.get('t'), params };
}

/** 「名前~値~値」を _ でつないだリスト（品目など）⇔ 配列 */
export function encodeList(rows: string[][]): string {
  return rows.map((r) => r.map((c) => c.replace(/[~_]/g, ' ')).join('~')).join('_');
}
export function decodeList(s: string | undefined, cols: number): string[][] {
  if (!s) return [];
  return s
    .split('_')
    .slice(0, 50)
    .map((r) => {
      const c = r.split('~').slice(0, cols);
      while (c.length < cols) c.push('');
      return c;
    });
}

/* ---- 前回の入力（ツールごと）。URL に条件が無いときだけ復元する ---- */
const INPUTS_KEY = 'sanyo:v1:inputs';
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
