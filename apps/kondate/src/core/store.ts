/** 端末のブラウザ（localStorage）への保存とバックアップ。外部には送らない。壊れたデータは読める分だけ読む */
import { normalizeOpts } from './menu.ts';
import type { Cat, Extra, Genre, MainIng, Recipe, Stock, Store, Theme, Week } from './types.ts';

export const STORE_KEY = 'kondate:v1';
export const MAX_RECIPES = 300;

export const emptyStore = (): Store => ({
  version: 1,
  week: null,
  servings: 2,
  myRecipes: [],
  checked: [],
  have: [],
  extras: [],
  stock: [],
  favorites: [],
  settings: { theme: 'auto', hideSeasoning: true, useStock: true, foodId: 'satou' },
});

const isStr = (v: unknown): v is string => typeof v === 'string';
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const strs = (v: unknown): string[] => (Array.isArray(v) ? v.filter(isStr) : []);
const ymdOk = (v: unknown): v is string => isStr(v) && /^\d{4}-\d{2}-\d{2}$/.test(v);

const CATS: Cat[] = ['main', 'side', 'soup'];
const GENRES: Genre[] = ['wa', 'yo', 'chu'];
const MAINS: MainIng[] = ['chicken', 'pork', 'beef', 'ground', 'fish', 'seafood', 'egg', 'tofu', 'veg', 'other'];

export function cleanRecipe(v: unknown): Recipe | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Partial<Recipe>;
  if (!isStr(o.id) || !isStr(o.title) || !o.title.trim()) return null;
  const r: Recipe = {
    id: o.id,
    title: o.title.slice(0, 80),
    cat: CATS.includes(o.cat as Cat) ? (o.cat as Cat) : 'main',
    genre: GENRES.includes(o.genre as Genre) ? (o.genre as Genre) : 'wa',
    main: MAINS.includes(o.main as MainIng) ? (o.main as MainIng) : 'other',
    time: isNum(o.time) ? Math.min(600, Math.max(1, Math.round(o.time))) : 20,
    tags: strs(o.tags).slice(0, 12),
    serves: isNum(o.serves) ? Math.min(20, Math.max(1, Math.round(o.serves))) : 2,
    ings: Array.isArray(o.ings) ? o.ings.filter((x) => Array.isArray(x) && isStr(x[0])).map((x) => [String(x[0]).slice(0, 60), isStr(x[1]) ? x[1].slice(0, 40) : ''] as [string, string]).slice(0, 60) : [],
    steps: strs(o.steps).map((s) => s.slice(0, 400)).slice(0, 30),
    user: true,
  };
  if (isNum(o.keep) && o.keep > 0) r.keep = Math.min(14, Math.round(o.keep));
  if (isStr(o.memo) && o.memo) r.memo = o.memo.slice(0, 1000);
  return r;
}

function cleanWeek(v: unknown): Week | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Partial<Week>;
  if (!ymdOk(o.start) || !isNum(o.seed) || !Array.isArray(o.days)) return null;
  const days = o.days
    .filter((d) => d && isStr(d.main))
    .map((d) => ({ main: d.main, side: isStr(d.side) ? d.side : '', soup: isStr(d.soup) ? d.soup : null }))
    .slice(0, 14);
  if (!days.length) return null;
  const opts = normalizeOpts({ ...(o.opts ?? {}), days: days.length });
  const rolls = Array.isArray(o.rolls) ? days.map((_, i) => (isNum(o.rolls![i]) ? o.rolls![i] : 0)) : days.map(() => 0);
  return { start: o.start, seed: Math.round(o.seed), opts, days, rolls };
}

function cleanStock(v: unknown): Stock | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Partial<Stock>;
  if (!isStr(o.id) || !isStr(o.name) || !o.name.trim()) return null;
  return { id: o.id, name: o.name.slice(0, 40), qty: isStr(o.qty) ? o.qty.slice(0, 20) : '', date: ymdOk(o.date) ? o.date : '', place: o.place === 'freezer' || o.place === 'pantry' ? o.place : 'fridge' };
}

function cleanExtra(v: unknown): Extra | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Partial<Extra>;
  if (!isStr(o.id) || !isStr(o.name) || !o.name.trim()) return null;
  return { id: o.id, name: o.name.slice(0, 40), amount: isStr(o.amount) ? o.amount.slice(0, 20) : '' };
}

export function sanitize(raw: unknown): Store {
  const s = emptyStore();
  if (!raw || typeof raw !== 'object') return s;
  const o = raw as Partial<Store>;
  s.week = cleanWeek(o.week);
  s.servings = isNum(o.servings) ? Math.min(12, Math.max(1, Math.round(o.servings))) : 2;
  s.myRecipes = Array.isArray(o.myRecipes) ? o.myRecipes.map(cleanRecipe).filter((x): x is Recipe => !!x).slice(0, MAX_RECIPES) : [];
  s.checked = strs(o.checked);
  s.have = strs(o.have);
  s.extras = Array.isArray(o.extras) ? o.extras.map(cleanExtra).filter((x): x is Extra => !!x) : [];
  s.stock = Array.isArray(o.stock) ? o.stock.map(cleanStock).filter((x): x is Stock => !!x) : [];
  s.favorites = strs(o.favorites);
  const st = (o.settings ?? {}) as Partial<Store['settings']>;
  s.settings = {
    theme: (['auto', 'light', 'dark'] as Theme[]).includes(st.theme as Theme) ? (st.theme as Theme) : 'auto',
    hideSeasoning: st.hideSeasoning !== false,
    useStock: st.useStock !== false,
    foodId: isStr(st.foodId) ? st.foodId : 'satou',
  };
  return s;
}

export function load(): Store {
  try {
    return sanitize(JSON.parse(localStorage.getItem(STORE_KEY) ?? 'null'));
  } catch {
    return emptyStore();
  }
}

export function save(s: Store): boolean {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(s));
    return true;
  } catch {
    return false;
  }
}

/** バックアップ（JSON） */
export function backupJson(s: Store, now: Date): string {
  return JSON.stringify({ app: 'kondate', exportedAt: now.toISOString(), data: s }, null, 2);
}

/** バックアップの読みこみ。形式が違えば null */
export function restoreJson(text: string): Store | null {
  try {
    const o = JSON.parse(text) as { app?: string; data?: unknown };
    if (!o || o.app !== 'kondate' || !o.data) return null;
    return sanitize(o.data);
  } catch {
    return null;
  }
}

export const newId = (p: string) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** 期限までの日数（今日 0、過ぎたら負） */
export function daysLeft(date: string, today: string): number | null {
  if (!ymdOk(date)) return null;
  const t = (x: string) => {
    const [y, m, d] = x.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((t(date) - t(today)) / 86400000);
}

export function sortStock(list: Stock[]): Stock[] {
  return list.slice().sort((a, b) => (a.date || '9999') .localeCompare(b.date || '9999') || a.name.localeCompare(b.name, 'ja'));
}
