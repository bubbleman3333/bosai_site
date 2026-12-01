/**
 * 端末への保存（localStorage だけ。サーバーには送らない）。キーは keigo:v1:*。
 * お気に入り・保存した文・メールの差し込み欄と条件・チェック中の文・設定。
 */
import type { Values } from './mail.ts';

export const KEYS = {
  favs: 'keigo:v1:favs',
  drafts: 'keigo:v1:drafts',
  mail: 'keigo:v1:mail',
  check: 'keigo:v1:check',
  settings: 'keigo:v1:settings',
  theme: 'keigo:theme',
} as const;

export type Fav = { text: string; from: string; at: number };
export type Draft = { id: string; title: string; text: string; at: number };
export type Settings = { theme: 'auto' | 'light' | 'dark' };
export type MailState = { purpose: string; audience: string; level: string; values: Values };

export const MAX_FAVS = 300;
export const MAX_DRAFTS = 100;
export const MAX_TEXT = 20000;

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
  return [{ ...d, text: d.text.slice(0, MAX_TEXT) }, ...list.filter((x) => x.id !== d.id)].slice(0, MAX_DRAFTS);
}

/** メールの条件と差し込み欄（文字列だけを残す） */
export function loadMail(): Partial<MailState> {
  const v = read<Record<string, unknown>>(KEYS.mail, {});
  if (!v || typeof v !== 'object') return {};
  const values: Values = {};
  if (v.values && typeof v.values === 'object') for (const [k, x] of Object.entries(v.values as Record<string, unknown>)) if (isStr(x)) (values as Record<string, string>)[k] = x.slice(0, 200);
  return { purpose: isStr(v.purpose) ? v.purpose : undefined, audience: isStr(v.audience) ? v.audience : undefined, level: isStr(v.level) ? v.level : undefined, values };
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
