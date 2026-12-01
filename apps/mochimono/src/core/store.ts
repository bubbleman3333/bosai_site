/** 端末のブラウザ（localStorage）への保存。外部には送らない。壊れたデータは読める分だけ読む */
import type { Cat, Item, List, MyTemplate, SortMode, Store, Theme } from './types.ts';

export const STORE_KEY = 'mochimono:v1';
export const MAX_LISTS = 60;

export const emptyStore = (): Store => ({ version: 1, current: null, lists: [], myTemplates: [], forgot: [], settings: { theme: 'auto', hideDone: false, sort: 'manual' } });

const isStr = (v: unknown): v is string => typeof v === 'string';
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

function cleanCats(v: unknown): Cat[] {
  const cats = Array.isArray(v) ? v.filter((c) => c && isStr(c.id) && isStr(c.name)).map((c) => ({ id: c.id, name: c.name })) : [];
  return cats.length ? cats : [{ id: 'other', name: 'その他' }];
}

function cleanItem(v: unknown, cats: Cat[]): Item | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Partial<Item>;
  if (!isStr(o.id) || !isStr(o.name)) return null;
  const it: Item = { id: o.id, name: o.name, cat: isStr(o.cat) && cats.some((c) => c.id === o.cat) ? o.cat : cats[0].id, qty: isNum(o.qty) ? Math.max(0, Math.round(o.qty)) : 1, unit: isStr(o.unit) ? o.unit : '', done: o.done === true };
  if (isStr(o.note) && o.note) it.note = o.note;
  if (isNum(o.due)) it.due = Math.round(o.due);
  if (o.star === true) it.star = true;
  return it;
}

function cleanList(v: unknown): List | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Partial<List>;
  if (!isStr(o.id) || !isStr(o.title)) return null;
  const cats = cleanCats(o.cats);
  const items = Array.isArray(o.items) ? o.items.map((i) => cleanItem(i, cats)).filter((x): x is Item => !!x) : [];
  const l: List = { id: o.id, title: o.title, tpl: isStr(o.tpl) ? o.tpl : 'custom', kind: o.kind === 'todo' ? 'todo' : 'pack', cats, items, created: isNum(o.created) ? o.created : 0, updated: isNum(o.updated) ? o.updated : 0 };
  if (o.cond && typeof o.cond === 'object') l.cond = o.cond;
  if (isStr(o.date) && /^\d{4}-\d{2}-\d{2}$/.test(o.date)) l.date = o.date;
  return l;
}

function cleanTpl(v: unknown): MyTemplate | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Partial<MyTemplate>;
  if (!isStr(o.id) || !isStr(o.name)) return null;
  const cats = cleanCats(o.cats);
  const items = Array.isArray(o.items) ? o.items.map((i) => cleanItem({ ...i, done: false }, cats)).filter((x): x is Item => !!x).map(({ done: _d, ...rest }) => rest) : [];
  return { id: o.id, name: o.name, kind: o.kind === 'todo' ? 'todo' : 'pack', cats, items, created: isNum(o.created) ? o.created : 0 };
}

export function sanitize(raw: unknown): Store {
  const s = emptyStore();
  if (!raw || typeof raw !== 'object') return s;
  const o = raw as Partial<Store>;
  s.lists = Array.isArray(o.lists) ? o.lists.map(cleanList).filter((x): x is List => !!x).slice(0, MAX_LISTS) : [];
  s.myTemplates = Array.isArray(o.myTemplates) ? o.myTemplates.map(cleanTpl).filter((x): x is MyTemplate => !!x) : [];
  s.forgot = Array.isArray(o.forgot) ? o.forgot.filter((f) => f && isStr(f.name) && isStr(f.tpl)).map((f) => ({ name: f.name, tpl: f.tpl, cat: isStr(f.cat) ? f.cat : '' })) : [];
  s.current = isStr(o.current) && s.lists.some((l) => l.id === o.current) ? o.current : null;
  const st = (o.settings ?? {}) as Partial<Store['settings']>;
  s.settings = {
    theme: (['auto', 'light', 'dark'] as Theme[]).includes(st.theme as Theme) ? (st.theme as Theme) : 'auto',
    hideDone: st.hideDone === true,
    sort: (['manual', 'undone', 'name', 'due'] as SortMode[]).includes(st.sort as SortMode) ? (st.sort as SortMode) : 'manual',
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

/** 毎回忘れる物の印を付け外しして、覚えておく一覧も更新する */
export function toggleForgot(forgot: Store['forgot'], name: string, tpl: string, cat: string, on: boolean): Store['forgot'] {
  const rest = forgot.filter((f) => !(f.name === name && f.tpl === tpl));
  return on ? [...rest, { name, tpl, cat }] : rest;
}
