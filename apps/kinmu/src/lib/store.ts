/**
 * 端末のブラウザ（localStorage）への保存。外部には送らない。
 * シフト表は 1 枚ずつ別のキーに入れ、一覧（目次）を別に持つ。
 */
import { normalizeSheet } from './sheet.ts';
import type { Sheet } from './types.ts';

export const KEYS = {
  index: 'kinmu:v1:index',
  sheet: (id: string) => `kinmu:v1:sheet:${id}`,
  current: 'kinmu:v1:current',
  prefs: 'kinmu:v1:prefs',
  theme: 'kinmu:theme',
};

export type SheetMeta = { id: string; title: string; year: number; month: number; updatedAt: number };

export type Prefs = {
  /** 手で入れたセルを自動で固定する */
  autoLock: boolean;
  /** 人件費に深夜割増の目安を入れる */
  latePremium: boolean;
  paper: 'A4' | 'A3';
  color: boolean;
  printSummary: boolean;
  printNote: boolean;
};

export const DEFAULT_PREFS: Prefs = { autoLock: true, latePremium: true, paper: 'A4', color: true, printSummary: true, printNote: true };

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, v: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(v));
    return true;
  } catch {
    return false;
  }
}

export const loadIndex = (): SheetMeta[] => {
  const v = read<SheetMeta[]>(KEYS.index, []);
  return Array.isArray(v) ? v.filter((x) => x && typeof x.id === 'string') : [];
};

export function loadSheet(id: string): Sheet | null {
  const s = read<Sheet | null>(KEYS.sheet(id), null);
  if (!s || !isSheetLike(s)) return null;
  return normalizeSheet(s);
}

export function isSheetLike(s: unknown): s is Sheet {
  const x = s as Sheet;
  return !!x && typeof x === 'object' && typeof x.id === 'string' && Number.isInteger(x.year) && Number.isInteger(x.month) && Array.isArray(x.members) && Array.isArray(x.patterns);
}

const meta = (s: Sheet): SheetMeta => ({ id: s.id, title: s.title, year: s.year, month: s.month, updatedAt: s.updatedAt });

/** 保存（一覧も更新）。容量オーバーなどで保存できなければ false */
export function saveSheet(s: Sheet): boolean {
  const ok = write(KEYS.sheet(s.id), s);
  const idx = loadIndex().filter((x) => x.id !== s.id);
  idx.unshift(meta(s));
  write(KEYS.index, idx);
  write(KEYS.current, s.id);
  return ok;
}

export function deleteSheet(id: string): SheetMeta[] {
  try {
    localStorage.removeItem(KEYS.sheet(id));
  } catch {
    /* 消せなくても一覧からは外す */
  }
  const idx = loadIndex().filter((x) => x.id !== id);
  write(KEYS.index, idx);
  return idx;
}

export const loadCurrentId = () => read<string | null>(KEYS.current, null);
export const setCurrentId = (id: string) => write(KEYS.current, id);

export const loadPrefs = (): Prefs => ({ ...DEFAULT_PREFS, ...read<Partial<Prefs>>(KEYS.prefs, {}) });
export const savePrefs = (p: Prefs) => write(KEYS.prefs, p);

// ---------- JSON バックアップ ----------

export type Backup = { app: 'kinmu'; version: 1; exportedAt: string; sheets: Sheet[] };

export function makeBackup(sheets: Sheet[], now = new Date()): Backup {
  return { app: 'kinmu', version: 1, exportedAt: now.toISOString(), sheets };
}

/** バックアップ（またはシフト表 1 枚の JSON）を読む。読めなければ null */
export function parseBackup(text: string): Sheet[] | null {
  try {
    const v = JSON.parse(text) as unknown;
    const list = isSheetLike(v) ? [v] : (v as Backup)?.app === 'kinmu' && Array.isArray((v as Backup).sheets) ? (v as Backup).sheets : null;
    if (!list) return null;
    const out = list.filter(isSheetLike).map((s) => normalizeSheet(s));
    return out.length ? out : null;
  } catch {
    return null;
  }
}

/** すべてのシフト表を読む（バックアップ用） */
export const loadAll = (): Sheet[] => loadIndex().map((m) => loadSheet(m.id)).filter((s): s is Sheet => !!s);
