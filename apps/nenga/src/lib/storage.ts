/**
 * 端末への保存（localStorage だけ。サーバーには送らない）。キーは nenga:v1:*。
 * お気に入りの文例・保存した文面・宛名の入力・設定。
 */
export const KEYS = {
  favs: 'nenga:v1:favs',
  drafts: 'nenga:v1:drafts',
  atena: 'nenga:v1:atena',
  maker: 'nenga:v1:maker',
  settings: 'nenga:v1:settings',
  theme: 'nenga:theme',
} as const;

export type Fav = { text: string; from: string; at: number };
export type Draft = { id: string; title: string; text: string; at: number };
export type Settings = { theme: 'auto' | 'light' | 'dark'; perLine: number };
export const DEFAULT_SETTINGS: Settings = { theme: 'auto', perLine: 15 };

export const MAX_FAVS = 200;
export const MAX_DRAFTS = 100;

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

export function loadFavs(): Fav[] {
  const v = read<unknown>(KEYS.favs, []);
  return Array.isArray(v) ? v.filter((f): f is Fav => !!f && isStr(f.text) && isStr(f.from) && typeof f.at === 'number').slice(0, MAX_FAVS) : [];
}

/** お気に入りの追加・解除（同じ文は 1 つだけ。新しいものが先頭） */
export function toggleFav(list: Fav[], text: string, from: string, now = Date.now()): Fav[] {
  if (list.some((f) => f.text === text)) return list.filter((f) => f.text !== text);
  return [{ text, from, at: now }, ...list].slice(0, MAX_FAVS);
}

export function loadDrafts(): Draft[] {
  const v = read<unknown>(KEYS.drafts, []);
  return Array.isArray(v) ? v.filter((d): d is Draft => !!d && isStr(d.id) && isStr(d.title) && isStr(d.text) && typeof d.at === 'number').slice(0, MAX_DRAFTS) : [];
}

export function upsertDraft(list: Draft[], d: Draft): Draft[] {
  return [d, ...list.filter((x) => x.id !== d.id)].slice(0, MAX_DRAFTS);
}

export function loadSettings(): Settings {
  const v = read<Partial<Settings>>(KEYS.settings, {});
  const theme = v.theme === 'light' || v.theme === 'dark' ? v.theme : 'auto';
  const perLine = typeof v.perLine === 'number' && v.perLine >= 8 && v.perLine <= 40 ? Math.round(v.perLine) : DEFAULT_SETTINGS.perLine;
  return { theme, perLine };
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
