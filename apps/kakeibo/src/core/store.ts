/**
 * 保存データの読み込み・修復・データ移行・バックアップ。
 * 古い形（version 1: 家計簿が 1 つだけの形）や、壊れた値が入っていても、読める部分を残して開けるようにする。
 */
import { DEFAULT_CATEGORIES, emptyStore, newBook } from './defaults.ts';
import { isYmd } from './date.ts';
import type { AppSettings, Book, Card, Category, Entry, Habit, Kind, PayMethod, Recurring, Store } from './types.ts';

export const STORAGE_KEY = 'kakeibo:v1:data';
export const BACKUP_APP = 'kakeibo';

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown, max = 200, def = '') => (typeof v === 'string' ? v.slice(0, max) : def);
const int = (v: unknown, min: number, max: number, def: number) => {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN;
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : def;
};
const kindOf = (v: unknown): Kind => (v === 'income' ? 'income' : 'expense');
const payOf = (v: unknown): PayMethod => (v === 'card' || v === 'emoney' || v === 'bank' ? v : 'cash');
const id = (v: unknown, def: string) => (typeof v === 'string' && /^[\w-]{1,40}$/.test(v) ? v : def);

function fixEntry(v: unknown, i: number): Entry | null {
  const o = obj(v);
  const amount = int(o.amount, 0, 99_999_999, 0);
  if (!isYmd(o.date) || amount <= 0) return null;
  const e: Entry = { id: id(o.id, `m${i}`), date: o.date, amount, kind: kindOf(o.kind), cat: id(o.cat, 'other'), pay: payOf(o.pay), memo: str(o.memo, 100), at: int(o.at, 0, 9e15, 0) };
  if (typeof o.cardId === 'string') e.cardId = id(o.cardId, '');
  if (typeof o.recurId === 'string') e.recurId = id(o.recurId, '');
  if (o.src === 'csv') e.src = 'csv';
  return e;
}

function fixCategory(v: unknown, i: number): Category | null {
  const o = obj(v);
  const name = str(o.name, 20).trim();
  if (!name) return null;
  const c: Category = { id: id(o.id, `c${i}`), name, icon: str(o.icon, 8) || '📦', kind: kindOf(o.kind), fixed: o.fixed === true };
  if (o.hidden === true) c.hidden = true;
  return c;
}

function fixRecurring(v: unknown, i: number): Recurring | null {
  const o = obj(v);
  const amount = int(o.amount, 0, 99_999_999, 0);
  if (amount <= 0 || !isYmd(o.start)) return null;
  const r: Recurring = {
    id: id(o.id, `r${i}`),
    kind: kindOf(o.kind),
    amount,
    cat: id(o.cat, 'other'),
    pay: payOf(o.pay),
    memo: str(o.memo, 100),
    every: o.every === 'yearly' ? 'yearly' : 'monthly',
    day: int(o.day, 1, 31, 1),
    month: int(o.month, 1, 12, 1),
    start: o.start,
    done: isYmd(o.done) ? o.done : o.start,
  };
  if (typeof o.cardId === 'string') r.cardId = id(o.cardId, '');
  if (o.paused === true) r.paused = true;
  return r;
}

function fixCard(v: unknown, i: number): Card | null {
  const o = obj(v);
  const name = str(o.name, 30).trim();
  if (!name) return null;
  return { id: id(o.id, `k${i}`), name, close: int(o.close, 1, 31, 31), pay: int(o.pay, 1, 31, 27), lag: int(o.lag, 0, 3, 1) };
}

function fixBook(v: unknown, i: number): Book {
  const o = obj(v);
  const b = newBook(id(o.id, i === 0 ? 'main' : `b${i}`), str(o.name, 30).trim() || (i === 0 ? 'わたしの家計簿' : `家計簿 ${i + 1}`));
  const cats = arr(o.categories).map(fixCategory).filter((x): x is Category => !!x);
  if (cats.length) {
    // 同じ id は先のものを残す。支出・収入のどちらかが空なら既定を足す
    const seen = new Set<string>();
    b.categories = cats.filter((c) => (seen.has(c.id) ? false : (seen.add(c.id), true)));
    for (const k of ['expense', 'income'] as const) if (!b.categories.some((c) => c.kind === k && !c.hidden)) b.categories.push(...DEFAULT_CATEGORIES.filter((c) => c.kind === k && !seen.has(c.id)).map((c) => ({ ...c })));
  }
  b.entries = arr(o.entries).map(fixEntry).filter((x): x is Entry => !!x);
  b.recurring = arr(o.recurring).map(fixRecurring).filter((x): x is Recurring => !!x);
  b.cards = arr(o.cards).map(fixCard).filter((x): x is Card => !!x);
  const s = obj(o.settings);
  const cb: Record<string, number> = {};
  for (const [k, val] of Object.entries(obj(s.catBudget))) {
    const n = int(val, 0, 99_999_999, 0);
    if (n > 0 && /^[\w-]{1,40}$/.test(k)) cb[k] = n;
  }
  b.settings = { monthStart: int(s.monthStart, 1, 31, 1), budget: int(s.budget, 0, 99_999_999, 0), catBudget: cb, saving: int(s.saving, 0, 99_999_999, 0) };
  return b;
}

function fixSettings(v: unknown): AppSettings {
  const o = obj(v);
  const s: AppSettings = { theme: o.theme === 'light' || o.theme === 'dark' ? o.theme : 'auto', stayAfterSave: o.stayAfterSave === true };
  const lock = obj(o.lock);
  if (typeof lock.salt === 'string' && typeof lock.hash === 'string' && /^[0-9a-f]{64}$/.test(lock.hash)) s.lock = { salt: lock.salt.slice(0, 64), hash: lock.hash };
  return s;
}

function fixHabit(v: unknown): Habit {
  const o = obj(v);
  const days = [...new Set(arr(o.days).filter(isYmd))].sort();
  const badges: Record<string, string> = {};
  for (const [k, d] of Object.entries(obj(o.badges))) if (isYmd(d) && /^[\w-]{1,40}$/.test(k)) badges[k] = d;
  const h: Habit = { days, badges };
  if (isYmd(o.lastBackup)) h.lastBackup = o.lastBackup;
  if (typeof o.reviewed === 'string' && /^\d{4}-\d{2}$/.test(o.reviewed)) h.reviewed = o.reviewed;
  return h;
}

/**
 * どんな値からでも Store を作る（データ移行を含む）。
 * - version 2: そのまま修復
 * - version 1（または version なし）: { entries, categories, settings, ... } の家計簿 1 つ → books[0] に
 */
export function migrate(raw: unknown): Store {
  const o = obj(raw);
  if (!Object.keys(o).length) return emptyStore();
  let booksRaw: unknown[];
  let current: unknown = o.current;
  if (o.version === 2 && Array.isArray(o.books)) booksRaw = o.books;
  else if (Array.isArray(o.entries) || Array.isArray(o.categories)) {
    // version 1: 家計簿 1 つ。予算などは settings にあり、テーマも settings に入っていた
    const s1 = obj(o.settings);
    booksRaw = [{ id: 'main', name: 'わたしの家計簿', entries: o.entries, categories: o.categories, recurring: o.recurring, cards: o.cards, settings: { monthStart: s1.monthStart ?? s1.startDay, budget: s1.budget, catBudget: s1.catBudget ?? s1.budgets, saving: s1.saving } }];
    current = 'main';
    o.settings = { theme: s1.theme };
    o.habit = o.habit ?? { days: o.logDays };
  } else return emptyStore();
  const books = booksRaw.slice(0, 20).map(fixBook);
  // 同じ id の家計簿があれば付け直す
  const seen = new Set<string>();
  for (const [i, b] of books.entries()) {
    if (seen.has(b.id)) b.id = `${b.id}-${i}`;
    seen.add(b.id);
  }
  if (!books.length) books.push(newBook('main', 'わたしの家計簿'));
  const cur = typeof current === 'string' && books.some((b) => b.id === current) ? current : books[0].id;
  return { version: 2, books, current: cur, settings: fixSettings(o.settings), habit: fixHabit(o.habit) };
}

export function load(storage: Pick<Storage, 'getItem'> = localStorage): Store {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    return raw ? migrate(JSON.parse(raw)) : emptyStore();
  } catch {
    return emptyStore();
  }
}

export function save(s: Store, storage: Pick<Storage, 'setItem'> = localStorage): boolean {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(s));
    return true;
  } catch {
    return false;
  }
}

/** バックアップの JSON（パスコードは含めない。復元先の端末で設定し直す） */
export function toBackup(s: Store, exportedAt: string): string {
  const settings = { ...s.settings };
  delete settings.lock;
  return JSON.stringify({ app: BACKUP_APP, exportedAt, ...s, settings }, null, 1);
}

export type RestoreResult = { ok: true; store: Store; books: number; entries: number } | { ok: false; error: string };

/** バックアップを読む。ほかのアプリの JSON や壊れたファイルは断る */
export function fromBackup(text: string): RestoreResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text.replace(/^﻿/, ''));
  } catch {
    return { ok: false, error: 'JSON として読めませんでした。書き出したバックアップのファイルを選んでください。' };
  }
  const o = obj(raw);
  if (o.app !== BACKUP_APP && o.version !== 2 && !Array.isArray(o.entries)) return { ok: false, error: 'Kakeibo のバックアップではないようです。' };
  const store = migrate(raw);
  return { ok: true, store, books: store.books.length, entries: store.books.reduce((a, b) => a + b.entries.length, 0) };
}

/** パスコードのハッシュ（SHA-256。端末内の簡易ロック用） */
export async function hashPin(pin: string, salt: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`kakeibo:${salt}:${pin}`));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
