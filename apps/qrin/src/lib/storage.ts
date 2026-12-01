/**
 * 端末のブラウザ（localStorage）への保存。外部には送らない。
 * 保存できない環境（プライベートモードなど）でも落ちないように、すべて try/catch で包む。
 */
import type { Forms, Kind } from './payload.ts';
import { DEFAULT_DESIGN, type Design } from './render.ts';

const KEY = {
  settings: 'qrin:v1:settings',
  history: 'qrin:v1:history',
  templates: 'qrin:v1:templates',
  draft: 'qrin:v1:draft',
};

export type Theme = 'auto' | 'light' | 'dark';
export type Settings = { theme: Theme; historyOn: boolean };
export const DEFAULT_SETTINGS: Settings = { theme: 'auto', historyOn: true };

export type HistoryItem = { id: string; at: number; kind: Kind; form: unknown; payload: string; summary: string; design: Design; pinned?: boolean };
export type Template = { id: string; name: string; design: Design; at: number };
export type Draft = { kind: Kind; forms: Forms; design: Design };

export const MAX_HISTORY = 50;
export const MAX_TEMPLATES = 30;
/** 履歴・テンプレートに保存するロゴ画像（data: URL）の上限。大きい画像は保存しない */
export const MAX_LOGO_CHARS = 200_000;

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

/** 古いバージョンの保存データでも欠けた項目を既定値で補う */
export function fixDesign(d: Partial<Design> | undefined): Design {
  return { ...DEFAULT_DESIGN, ...(d ?? {}) };
}

/** 保存用: 大きすぎるロゴは外す */
export function storableDesign(d: Design): Design {
  return d.logo && d.logo.startsWith('data:') && d.logo.length > MAX_LOGO_CHARS ? { ...d, logo: null } : d;
}

export const loadSettings = (): Settings => ({ ...DEFAULT_SETTINGS, ...read<Partial<Settings>>(KEY.settings, {}) });
export const saveSettings = (s: Settings) => write(KEY.settings, s);

export function loadHistory(): HistoryItem[] {
  const h = read<HistoryItem[]>(KEY.history, []);
  return Array.isArray(h) ? h.map((x) => ({ ...x, design: fixDesign(x.design) })) : [];
}
export const saveHistory = (h: HistoryItem[]) => write(KEY.history, h);

/**
 * 履歴に追加する。同じ中身があれば先頭に移動して更新。ピン留め以外は MAX_HISTORY 件まで
 */
export function addHistory(list: HistoryItem[], item: Omit<HistoryItem, 'id' | 'at'>, now = Date.now()): HistoryItem[] {
  const prev = list.find((x) => x.payload === item.payload && x.kind === item.kind);
  const next: HistoryItem = { ...item, design: storableDesign(item.design), id: prev?.id ?? uid(), at: now, pinned: prev?.pinned };
  const rest = list.filter((x) => x !== prev);
  const out = [next, ...rest];
  const pinned = out.filter((x) => x.pinned);
  const others = out.filter((x) => !x.pinned).slice(0, Math.max(0, MAX_HISTORY - pinned.length));
  return out.filter((x) => x.pinned || others.includes(x));
}

export function loadTemplates(): Template[] {
  const t = read<Template[]>(KEY.templates, []);
  return Array.isArray(t) ? t.map((x) => ({ ...x, design: fixDesign(x.design) })) : [];
}
export const saveTemplates = (t: Template[]) => write(KEY.templates, t);

export function loadDraft(): Draft | null {
  return read<Draft | null>(KEY.draft, null);
}
export const saveDraft = (d: Draft) => write(KEY.draft, { ...d, design: storableDesign(d.design) });

export function clearAll() {
  try {
    for (const k of Object.values(KEY)) localStorage.removeItem(k);
  } catch {
    /* 無視 */
  }
}
