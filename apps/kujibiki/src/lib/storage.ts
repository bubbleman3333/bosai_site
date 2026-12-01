/** 端末のブラウザ（localStorage）への保存。外部には送らない。保存できない環境でも画面は動かす */
import { normalizeHistory, type Rec } from './record.ts';
import { normalizeState, type State } from './state.ts';

export const SKEY = {
  state: 'kujibiki:v1:state',
  history: 'kujibiki:v1:history',
  rosters: 'kujibiki:v1:rosters',
  prefs: 'kujibiki:v1:prefs',
  theme: 'kujibiki:theme',
};

export type SavedRoster = { name: string; text: string; at: number };
export type Prefs = { sound: boolean; tool?: string };

function read(key: string): unknown {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as unknown) : null;
  } catch {
    return null;
  }
}
function write(key: string, v: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {
    /* 容量オーバー・プライベートモードなど */
  }
}

export const loadState = (): State => normalizeState(read(SKEY.state));
export const saveState = (s: State) => write(SKEY.state, s);

export const loadHistory = (): Rec[] => normalizeHistory(read(SKEY.history));
export const saveHistory = (h: Rec[]) => write(SKEY.history, h);

export function loadRosters(): SavedRoster[] {
  const v = read(SKEY.rosters);
  return Array.isArray(v) ? v.filter((r): r is SavedRoster => !!r && typeof r.name === 'string' && typeof r.text === 'string').slice(0, 50) : [];
}
export const saveRosters = (r: SavedRoster[]) => write(SKEY.rosters, r);

/** 同じ名前の名簿は上書き。新しいものを先頭に */
export function upsertRoster(list: SavedRoster[], name: string, text: string, at: number): SavedRoster[] {
  const n = name.trim().slice(0, 40) || '名簿';
  return [{ name: n, text, at }, ...list.filter((r) => r.name !== n)].slice(0, 50);
}

export function loadPrefs(): Prefs {
  const v = read(SKEY.prefs) as Partial<Prefs> | null;
  return { sound: v?.sound !== false, tool: typeof v?.tool === 'string' ? v.tool : undefined };
}
export const savePrefs = (p: Prefs) => write(SKEY.prefs, p);

export type Theme = 'auto' | 'light' | 'dark';
export function loadTheme(): Theme {
  try {
    const t = localStorage.getItem(SKEY.theme);
    return t === 'light' || t === 'dark' ? t : 'auto';
  } catch {
    return 'auto';
  }
}
export function applyTheme(t: Theme) {
  try {
    if (t === 'auto') localStorage.removeItem(SKEY.theme);
    else localStorage.setItem(SKEY.theme, t);
  } catch {
    /* 保存できなくても表示は切り替える */
  }
  if (t === 'auto') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = t;
}
