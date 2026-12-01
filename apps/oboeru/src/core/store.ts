/** 保存（localStorage）・壊れた値の修復・バックアップ */
import { isYmd } from './date.ts';
import { EASE_MAX, EASE_MIN, EASE_START, newSrs, review } from './srs.ts';
import type { Card, Data, DayLog, Deck, Rating, Settings, Srs } from './types.ts';

export const KEY = 'oboeru:v1:data';

export const DEFAULT_SETTINGS: Settings = { theme: 'auto', newPerDay: 20, reviewPerDay: 200, goal: 30, autoSpeak: false, rate: 1, strict: 'normal' };

export const emptyData = (): Data => ({ version: 1, decks: [], cards: [], log: {}, settings: { ...DEFAULT_SETTINGS }, best: 0 });

let seq = 0;
export const uid = (p = 'c') => `${p}${Date.now().toString(36)}${(seq++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

const str = (v: unknown, max = 5000) => (typeof v === 'string' ? v.slice(0, max) : '');
const num = (v: unknown, def: number, min: number, max: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : def);

function repairSrs(v: unknown): Srs {
  const s = v && typeof v === 'object' ? (v as Partial<Srs>) : {};
  const base = newSrs();
  return {
    due: isYmd(s.due) ? s.due : base.due,
    interval: Math.round(num(s.interval, 0, 0, 3650)),
    ease: num(s.ease, EASE_START, EASE_MIN, EASE_MAX),
    reps: Math.round(num(s.reps, 0, 0, 1e6)),
    lapses: Math.round(num(s.lapses, 0, 0, 1e6)),
    last: isYmd(s.last) ? s.last : '',
  };
}

/** 読み込んだ値を、使える形にそろえる（足りない値は既定、変な値は捨てる） */
export function repair(v: unknown): Data {
  const d = v && typeof v === 'object' ? (v as Partial<Data>) : {};
  const decks: Deck[] = (Array.isArray(d.decks) ? d.decks : [])
    .filter((x): x is Deck => !!x && typeof x.id === 'string')
    .map((x) => ({ id: x.id, name: str(x.name, 80) || '無題のデッキ', created: num(x.created, 0, 0, 1e15), ...(typeof x.sample === 'string' ? { sample: x.sample } : {}) }));
  const ids = new Set(decks.map((x) => x.id));
  const cards: Card[] = (Array.isArray(d.cards) ? d.cards : [])
    .filter((x): x is Card => !!x && typeof x.id === 'string' && ids.has(x.deck))
    .map((x) => ({
      id: x.id,
      deck: x.deck,
      front: str(x.front),
      back: str(x.back),
      note: str(x.note),
      tags: Array.isArray(x.tags) ? x.tags.filter((t) => typeof t === 'string').slice(0, 20) : [],
      ...(typeof x.img === 'string' && x.img.startsWith('data:image/') ? { img: x.img } : {}),
      created: num(x.created, 0, 0, 1e15),
      srs: repairSrs(x.srs),
      seen: Math.round(num(x.seen, 0, 0, 1e7)),
      ok: Math.round(num(x.ok, 0, 0, 1e7)),
    }));
  const log: Record<string, DayLog> = {};
  if (d.log && typeof d.log === 'object') {
    for (const [k, l] of Object.entries(d.log)) {
      if (!isYmd(k) || !l || typeof l !== 'object') continue;
      const n = Math.round(num((l as DayLog).n, 0, 0, 1e6));
      log[k] = { n, ok: Math.round(num((l as DayLog).ok, 0, 0, n)), fresh: Math.round(num((l as DayLog).fresh, 0, 0, n)) };
    }
  }
  const s = (d.settings && typeof d.settings === 'object' ? d.settings : {}) as Partial<Settings>;
  const settings: Settings = {
    theme: s.theme === 'light' || s.theme === 'dark' ? s.theme : 'auto',
    newPerDay: Math.round(num(s.newPerDay, DEFAULT_SETTINGS.newPerDay, 0, 999)),
    reviewPerDay: Math.round(num(s.reviewPerDay, DEFAULT_SETTINGS.reviewPerDay, 1, 9999)),
    goal: Math.round(num(s.goal, DEFAULT_SETTINGS.goal, 1, 9999)),
    autoSpeak: s.autoSpeak === true,
    rate: num(s.rate, 1, 0.5, 2),
    strict: s.strict === 'loose' || s.strict === 'strict' ? s.strict : 'normal',
  };
  return { version: 1, decks, cards, log, settings, best: Math.round(num(d.best, 0, 0, 1e6)) };
}

export function load(): Data {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? repair(JSON.parse(raw)) : emptyData();
  } catch {
    return emptyData();
  }
}

/** 保存。容量があふれたら false */
export function save(d: Data): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(d));
    return true;
  } catch {
    return false;
  }
}

/** 評価を反映（カードの予定・回数・日ごとの記録）。cram は予定を変えない練習 */
export function applyRating(d: Data, cardId: string, r: Rating, today: string, cram = false): Data {
  let wasNew = false;
  const cards = d.cards.map((c) => {
    if (c.id !== cardId) return c;
    wasNew = c.srs.last === '' && c.srs.reps === 0;
    return { ...c, srs: cram ? c.srs : review(c.srs, r, today), seen: c.seen + 1, ok: c.ok + (r >= 3 ? 1 : 0) };
  });
  const l = d.log[today] ?? { n: 0, ok: 0, fresh: 0 };
  const log = { ...d.log, [today]: { n: l.n + 1, ok: l.ok + (r >= 3 ? 1 : 0), fresh: l.fresh + (wasNew && !cram ? 1 : 0) } };
  return { ...d, cards, log };
}

/** バックアップ（JSON） */
export const backupJson = (d: Data) => JSON.stringify({ app: 'oboeru', exported: new Date().toISOString(), ...d }, null, 1);

/** バックアップを読む。Oboeru のものでなければ null */
export function readBackup(text: string): Data | null {
  try {
    const v = JSON.parse(text) as { app?: string; decks?: unknown; cards?: unknown };
    if (!v || typeof v !== 'object' || (v.app !== 'oboeru' && !Array.isArray(v.decks))) return null;
    return repair(v);
  } catch {
    return null;
  }
}

/** 保存データのおおよその大きさ（バイト） */
export const sizeOf = (d: Data) => new Blob([JSON.stringify(d)]).size;
