/**
 * 画面の状態・共有 URL（# より後ろ）・設定・お気に入り・履歴。
 * 「#」より後ろはサーバーへ送られないので、共有 URL を開いても入力内容は外部に送信されない。
 */
import { CATEGORIES, categoryById, unitById } from './units.ts';
import { INGREDIENTS, MEASURES, type Measure } from './cooking.ts';
import { CLOTHES, HAT_SYSTEMS, RING_SYSTEMS, SHOES, SIZE_KINDS, type SizeKind } from './sizes.ts';
import { DEFAULT_FORMAT, isDigits, type Digits } from './format.ts';
import { TATAMI } from './units.ts';

export const VIEWS = ['convert', 'cook', 'size', 'estate', 'table', 'history', 'settings'] as const;
export type View = (typeof VIEWS)[number];
export const VIEW_NAMES: Record<View, string> = {
  convert: '単位換算',
  cook: '料理',
  size: 'サイズ',
  estate: '不動産',
  table: '換算表',
  history: '履歴・お気に入り',
  settings: '設定',
};
export const isView = (v: unknown): v is View => typeof v === 'string' && (VIEWS as readonly string[]).includes(v);

export type ConvState = { c: string; f: string; t: string; /** 入力した側 */ side: 'a' | 'b'; x: string };
export type CookState = { ing: string; amt: string; m: Measure; ovenC: string };
export type SizeState = { k: SizeKind; g: string; s: string; z: string };
export type EstateState = { tp: string; mp: string; pside: 'tsubo' | 'm2'; jo: string; jt: string; la: string; lu: 'm2' | 'tsubo' };
export type TableState = { c: string; f: string; t: string; start: string; end: string; step: string };

export type AppState = { view: View; conv: ConvState; cook: CookState; size: SizeState; estate: EstateState; table: TableState };

export const DEFAULT_STATE: AppState = {
  view: 'convert',
  conv: { c: 'length', f: 'in', t: 'cm', side: 'a', x: '1' },
  cook: { ing: 'sugar', amt: '1', m: 'tbsp', ovenC: '180' },
  size: { k: 'shoe', g: 'men', s: 'jp', z: '26.5' },
  estate: { tp: '1000000', mp: '', pside: 'tsubo', jo: '6', jt: 'edo', la: '100', lu: 'm2' },
  table: { c: 'length', f: 'in', t: 'cm', start: '1', end: '40', step: '1' },
};

/** 数値の入力として共有してよい文字（式も可）。長すぎるものは捨てる */
const NUM_RE = /^[0-9０-９.．,，+\-−*/×÷() %½¼¾⅛eE]{1,40}$/;
const okNum = (v: string | null): v is string => v !== null && NUM_RE.test(v);
const SIZE_VAL_RE = /^[0-9A-Za-z.½/ 号（）()+-]{1,12}$/;

export function sizeTables(k: SizeKind) {
  return k === 'shoe' ? SHOES : k === 'cloth' ? CLOTHES : [];
}
export function sizeSystems(k: SizeKind, g: string): { id: string; name: string }[] {
  if (k === 'ring') return [...RING_SYSTEMS];
  if (k === 'hat') return [...HAT_SYSTEMS];
  const t = sizeTables(k).find((x) => x.id === g) ?? sizeTables(k)[0];
  return t.columns;
}

/** 状態を「#…」にする（いまの画面の分だけ） */
export function encodeHash(s: AppState): string {
  const p = new URLSearchParams();
  p.set('v', s.view);
  const v = s.view;
  if (v === 'convert') {
    p.set('c', s.conv.c);
    p.set('f', s.conv.f);
    p.set('t', s.conv.t);
    if (s.conv.x.trim()) p.set(s.conv.side === 'b' ? 'y' : 'x', s.conv.x.trim());
  } else if (v === 'cook') {
    p.set('ing', s.cook.ing);
    p.set('m', s.cook.m);
    if (s.cook.amt.trim()) p.set('a', s.cook.amt.trim());
  } else if (v === 'size') {
    p.set('k', s.size.k);
    if (s.size.k === 'shoe' || s.size.k === 'cloth') p.set('g', s.size.g);
    p.set('s', s.size.s);
    if (s.size.z.trim()) p.set('z', s.size.z.trim());
  } else if (v === 'estate') {
    if (s.estate.pside === 'm2' ? s.estate.mp : s.estate.tp) p.set(s.estate.pside === 'm2' ? 'mp' : 'tp', s.estate.pside === 'm2' ? s.estate.mp : s.estate.tp);
    if (s.estate.jo) p.set('jo', s.estate.jo);
    p.set('jt', s.estate.jt);
    if (s.estate.la) p.set('la', s.estate.la);
    p.set('lu', s.estate.lu);
  } else if (v === 'table') {
    p.set('c', s.table.c);
    p.set('f', s.table.f);
    p.set('t', s.table.t);
    p.set('from', s.table.start);
    p.set('to', s.table.end);
    p.set('step', s.table.step);
  }
  return `#${p.toString()}`;
}

/** 「#…」を読む。知らない値・壊れた値は無視して、既定の状態に重ねる */
export function decodeHash(hash: string, base: AppState = DEFAULT_STATE): AppState {
  const p = new URLSearchParams(hash.replace(/^#/, ''));
  const s: AppState = structuredCloneSafe(base);
  const v = p.get('v');
  if (isView(v)) s.view = v;
  const pairOk = (c: string | null, f: string | null, t: string | null) => {
    const cat = c ? categoryById(c) : undefined;
    return !!cat && !!f && !!t && !!unitById(cat, f) && !!unitById(cat, t);
  };
  if (s.view === 'convert') {
    const c = p.get('c');
    const cat = c ? categoryById(c) : undefined;
    if (cat) {
      const f = p.get('f');
      const t = p.get('t');
      s.conv = { ...s.conv, c: cat.id, f: pairOk(c, f, t) ? f! : cat.from, t: pairOk(c, f, t) ? t! : cat.to };
    }
    const x = p.get('x');
    const y = p.get('y');
    if (okNum(y)) s.conv = { ...s.conv, side: 'b', x: y };
    else if (okNum(x)) s.conv = { ...s.conv, side: 'a', x };
  } else if (s.view === 'cook') {
    const ing = p.get('ing');
    if (ing && INGREDIENTS.some((i) => i.id === ing)) s.cook.ing = ing;
    const m = p.get('m');
    if (m && MEASURES.some((x) => x.id === m)) s.cook.m = m as Measure;
    const a = p.get('a');
    if (okNum(a)) s.cook.amt = a;
  } else if (s.view === 'size') {
    const k = p.get('k');
    if (k && SIZE_KINDS.some((x) => x.id === k)) {
      s.size.k = k as SizeKind;
      const tables = sizeTables(s.size.k);
      const g = p.get('g');
      s.size.g = tables.length ? (tables.some((t) => t.id === g) ? g! : tables[0].id) : '';
      const systems = sizeSystems(s.size.k, s.size.g);
      const sys = p.get('s');
      s.size.s = systems.some((x) => x.id === sys) ? sys! : systems[0].id;
      const z = p.get('z');
      s.size.z = z && SIZE_VAL_RE.test(z) ? z : '';
    }
  } else if (s.view === 'estate') {
    const tp = p.get('tp');
    const mp = p.get('mp');
    if (okNum(mp)) s.estate = { ...s.estate, mp, tp: '', pside: 'm2' };
    else if (okNum(tp)) s.estate = { ...s.estate, tp, mp: '', pside: 'tsubo' };
    const jo = p.get('jo');
    if (okNum(jo)) s.estate.jo = jo;
    const jt = p.get('jt');
    if (jt && TATAMI.some((t) => t.id === jt)) s.estate.jt = jt;
    const la = p.get('la');
    if (okNum(la)) s.estate.la = la;
    const lu = p.get('lu');
    if (lu === 'm2' || lu === 'tsubo') s.estate.lu = lu;
  } else if (s.view === 'table') {
    const c = p.get('c');
    const f = p.get('f');
    const t = p.get('t');
    if (pairOk(c, f, t)) s.table = { ...s.table, c: c!, f: f!, t: t! };
    for (const [k, key] of [['from', 'start'], ['to', 'end'], ['step', 'step']] as const) {
      const val = p.get(k);
      if (okNum(val)) s.table[key] = val;
    }
  }
  return s;
}

function structuredCloneSafe<T>(x: T): T {
  return JSON.parse(JSON.stringify(x)) as T;
}

// ---- 設定 ----

export type Theme = 'system' | 'light' | 'dark';
export type Settings = { digits: Digits; group: boolean; tatami: string };
export const DEFAULT_SETTINGS: Settings = { digits: DEFAULT_FORMAT.digits, group: DEFAULT_FORMAT.group, tatami: 'edo' };

export function sanitizeSettings(raw: unknown): Settings {
  const r = raw && typeof raw === 'object' ? (raw as Partial<Settings>) : {};
  return {
    digits: isDigits(r.digits) ? r.digits : DEFAULT_SETTINGS.digits,
    group: typeof r.group === 'boolean' ? r.group : DEFAULT_SETTINGS.group,
    tatami: typeof r.tatami === 'string' && TATAMI.some((t) => t.id === r.tatami) ? r.tatami : DEFAULT_SETTINGS.tatami,
  };
}

// ---- お気に入り（よく使う換算） ----

export type Fav = { c: string; f: string; t: string };
export const FAV_MAX = 24;
export const SUGGESTED_FAVS: Fav[] = [
  { c: 'area', f: 'tsubo', t: 'm2' },
  { c: 'length', f: 'in', t: 'cm' },
  { c: 'mass', f: 'lb', t: 'kg' },
  { c: 'temp', f: 'f', t: 'c' },
  { c: 'length', f: 'ft', t: 'cm' },
  { c: 'mass', f: 'oz', t: 'g' },
];

export const validFav = (x: unknown): x is Fav => {
  if (!x || typeof x !== 'object') return false;
  const v = x as Fav;
  const cat = categoryById(v.c);
  return !!cat && !!unitById(cat, v.f) && !!unitById(cat, v.t);
};
export const sameFav = (a: Fav, b: Fav) => a.c === b.c && a.f === b.f && a.t === b.t;

export function toggleFav(list: Fav[], f: Fav): Fav[] {
  return list.some((x) => sameFav(x, f)) ? list.filter((x) => !sameFav(x, f)) : [f, ...list].slice(0, FAV_MAX);
}
export const sanitizeFavs = (raw: unknown): Fav[] => (Array.isArray(raw) ? raw.filter(validFav).slice(0, FAV_MAX) : []);

export function favLabel(f: Fav): string {
  const cat = categoryById(f.c)!;
  return `${unitById(cat, f.f)!.sym} → ${unitById(cat, f.t)!.sym}`;
}

// ---- 履歴 ----

export type HistoryItem = { id: string; at: number; view: View; hash: string; text: string };
export const HISTORY_MAX = 100;

export function pushHistory(list: HistoryItem[], item: HistoryItem): HistoryItem[] {
  // 直前と同じ内容なら積まない。同じ換算の入力途中（12 → 120）は最後の 1 件に置きかえる
  const head = list[0];
  if (head && head.text === item.text) return list;
  if (head && head.view === item.view && item.at - head.at < 4000 && sameKind(head.hash, item.hash)) return [item, ...list.slice(1)];
  return [item, ...list].slice(0, HISTORY_MAX);
}

function sameKind(a: string, b: string): boolean {
  const pa = new URLSearchParams(a.replace(/^#/, ''));
  const pb = new URLSearchParams(b.replace(/^#/, ''));
  for (const k of ['v', 'c', 'f', 't', 'ing', 'm', 'k', 'g', 's']) if (pa.get(k) !== pb.get(k)) return false;
  return true;
}

export const sanitizeHistory = (raw: unknown): HistoryItem[] =>
  Array.isArray(raw)
    ? raw
        .filter(
          (x): x is HistoryItem =>
            !!x && typeof x === 'object' && typeof x.id === 'string' && typeof x.at === 'number' && isView(x.view) && typeof x.hash === 'string' && typeof x.text === 'string',
        )
        .slice(0, HISTORY_MAX)
    : [];

/** CSV の 1 セル（数式として読まれないように、先頭の = + - @ には ' を付ける。数値は除く） */
export function csvCell(v: string): string {
  let s = v;
  if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
export const toCsv = (rows: string[][]) => `﻿${rows.map((r) => r.map(csvCell).join(',')).join('\r\n')}\r\n`;

export const CATEGORY_IDS = CATEGORIES.map((c) => c.id);
