/**
 * 端末内（localStorage）への保存。サーバーには何も送らない。
 * 読めない・壊れているときは空として扱い、アプリは動かし続ける。
 */
import type { EventRecord, MyAnswer } from './types.ts';

export const KEYS = {
  events: 'hiroba:v1:events',
  mine: 'hiroba:v1:mine',
  theme: 'hiroba:theme',
  guide: 'hiroba:guide-done',
  pro: 'hiroba:pro',
  lastName: 'hiroba:v1:name',
};

/** 無料版で保存できる幹事のイベント数 */
export const FREE_LIMIT = 10;

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export function safeStorage(): Store | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function getItem(key: string, s: Store | null = safeStorage()): string | null {
  try {
    return s?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

export function setItem(key: string, value: string | null, s: Store | null = safeStorage()): boolean {
  try {
    if (!s) return false;
    if (value === null) s.removeItem(key);
    else s.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function readList<T>(key: string, ok: (x: T) => boolean, s?: Store | null): T[] {
  try {
    const raw = getItem(key, s === undefined ? safeStorage() : s);
    if (!raw) return [];
    const data = JSON.parse(raw);
    return Array.isArray(data) ? data.filter((x) => x && ok(x)) : [];
  } catch {
    return [];
  }
}

export const loadEvents = (s?: Store | null) =>
  readList<EventRecord>(KEYS.events, (r) => !!r.def && typeof r.def.id === 'string' && Array.isArray(r.answers) && Array.isArray(r.def.candidates), s).map((r) => ({
    ...r,
    invitees: Array.isArray(r.invitees) ? r.invitees : [],
    decided: typeof r.decided === 'number' ? r.decided : null,
    paid: r.paid && typeof r.paid === 'object' ? r.paid : {},
  }));
export const saveEvents = (list: EventRecord[], s?: Store | null) => setItem(KEYS.events, JSON.stringify(list), s === undefined ? safeStorage() : s);

export const loadMine = (s?: Store | null) => readList<MyAnswer>(KEYS.mine, (m) => !!m.def && !!m.answer && typeof m.def.id === 'string', s);
export const saveMine = (list: MyAnswer[], s?: Store | null) => setItem(KEYS.mine, JSON.stringify(list.slice(0, 50)), s === undefined ? safeStorage() : s);

export const isPro = () => getItem(KEYS.pro) === '1';

export type Theme = 'auto' | 'light' | 'dark';

export function getTheme(): Theme {
  const t = getItem(KEYS.theme);
  return t === 'light' || t === 'dark' ? t : 'auto';
}

export function applyTheme(t: Theme) {
  setItem(KEYS.theme, t === 'auto' ? null : t);
  if (t === 'auto') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = t;
}
