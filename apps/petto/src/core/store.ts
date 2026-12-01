/** 保存（localStorage）・バックアップ（JSON）・CSV の書き出し。外部には送らない */
import { isDate } from './date.ts';
import { DEFAULT_CHECKS } from './records.ts';
import type { CareItem, CostRec, Pet, Store, WeightRec } from './types.ts';

export const STORE_KEY = 'petto:v1:data';

export const emptyStore = (): Store => ({ version: 1, pets: [], current: '', weights: [], checks: {}, care: [], costs: [], settings: { theme: 'auto' } });

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

const str = (v: unknown, max = 200) => (typeof v === 'string' ? v.slice(0, max) : '');
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : NaN);
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

function cleanPet(p: unknown): Pet | null {
  if (!isObj(p) || typeof p.id !== 'string' || !p.id) return null;
  const species = p.species === 'cat' ? 'cat' : 'dog';
  const size = ['small', 'medium', 'large', 'giant'].includes(p.size as string) ? (p.size as Pet['size']) : 'small';
  const checks = Array.isArray(p.checks)
    ? p.checks.filter((c): c is { id: string; label: string } => isObj(c) && typeof c.id === 'string' && typeof c.label === 'string').map((c) => ({ id: c.id, label: c.label.slice(0, 30) }))
    : DEFAULT_CHECKS[species].map((c) => ({ ...c }));
  const photo = typeof p.photo === 'string' && p.photo.startsWith('data:image/') ? p.photo : undefined;
  const notes: Record<string, string> = {};
  if (isObj(p.notes)) for (const [k, v] of Object.entries(p.notes)) if (typeof v === 'string') notes[k.slice(0, 40)] = v.slice(0, 1000);
  const food = isObj(p.food) ? (Object.fromEntries(Object.entries(p.food).filter(([, v]) => typeof v === 'number' || typeof v === 'string')) as Pet['food']) : undefined;
  return {
    id: p.id,
    name: str(p.name, 40) || 'なまえ未設定',
    species,
    size,
    birthday: isDate(p.birthday) ? p.birthday : '',
    birthdayGuess: !!p.birthdayGuess,
    sex: p.sex === 'male' || p.sex === 'female' ? p.sex : '',
    neutered: !!p.neutered,
    breed: str(p.breed, 60),
    color: str(p.color, 60),
    photo,
    chip: str(p.chip, 40),
    food,
    checks,
    notes,
    createdAt: Number.isFinite(p.createdAt) ? (p.createdAt as number) : 0,
  };
}

/** 読み込んだデータを、壊れた項目を落としながら Store に整える。形が違えば null */
export function normalize(raw: unknown): Store | null {
  if (!isObj(raw) || raw.version !== 1 || !Array.isArray(raw.pets)) return null;
  const pets = raw.pets.map(cleanPet).filter((p): p is Pet => !!p);
  const ids = new Set(pets.map((p) => p.id));
  const weights: WeightRec[] = (Array.isArray(raw.weights) ? raw.weights : [])
    .filter((w): w is Record<string, unknown> => isObj(w) && ids.has(w.petId as string) && isDate(w.date) && num(w.kg) > 0)
    .map((w) => ({ id: str(w.id) || uid(), petId: w.petId as string, date: w.date as string, kg: num(w.kg), memo: str(w.memo) }));
  const costs: CostRec[] = (Array.isArray(raw.costs) ? raw.costs : [])
    .filter((c): c is Record<string, unknown> => isObj(c) && ids.has(c.petId as string) && isDate(c.date) && num(c.amount) >= 0)
    .map((c) => ({ id: str(c.id) || uid(), petId: c.petId as string, date: c.date as string, amount: Math.round(num(c.amount)), cat: (typeof c.cat === 'string' ? c.cat : 'other') as CostRec['cat'], memo: str(c.memo) }));
  const care: CareItem[] = (Array.isArray(raw.care) ? raw.care : [])
    .filter((c): c is Record<string, unknown> => isObj(c) && ids.has(c.petId as string))
    .map((c) => {
      const every = isObj(c.every) ? { n: Math.max(0, Math.floor(num(c.every.n)) || 0), unit: (['day', 'week', 'month', 'year'].includes(c.every.unit as string) ? c.every.unit : 'month') as CareItem['every']['unit'] } : { n: 0, unit: 'day' as const };
      const season = isObj(c.season) && num(c.season.from) >= 1 && num(c.season.to) <= 12 ? { from: num(c.season.from), to: num(c.season.to) } : undefined;
      return {
        id: str(c.id) || uid(),
        petId: c.petId as string,
        kind: (typeof c.kind === 'string' ? c.kind : 'other') as CareItem['kind'],
        title: str(c.title, 60),
        last: isDate(c.last) ? c.last : '',
        every,
        next: isDate(c.next) ? c.next : '',
        season,
        memo: str(c.memo, 300),
        history: Array.isArray(c.history) ? c.history.filter(isDate) : [],
      };
    });
  const checks: Store['checks'] = {};
  if (isObj(raw.checks)) {
    for (const [pid, days] of Object.entries(raw.checks)) {
      if (!ids.has(pid) || !isObj(days)) continue;
      checks[pid] = {};
      for (const [d, list] of Object.entries(days)) if (isDate(d) && Array.isArray(list)) checks[pid][d] = list.filter((x): x is string => typeof x === 'string');
    }
  }
  const st = isObj(raw.settings) ? raw.settings : {};
  const theme = st.theme === 'light' || st.theme === 'dark' ? st.theme : 'auto';
  const sim = isObj(raw.sim) ? (Object.fromEntries(Object.entries(raw.sim).filter(([, v]) => typeof v === 'number')) as Record<string, number>) : undefined;
  return {
    version: 1,
    pets,
    current: ids.has(raw.current as string) ? (raw.current as string) : (pets[0]?.id ?? ''),
    weights,
    checks,
    care,
    costs,
    settings: { theme, lastBackup: isDate(st.lastBackup) ? st.lastBackup : undefined },
    sim,
  };
}

export function load(): Store {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return emptyStore();
    return normalize(JSON.parse(raw)) ?? emptyStore();
  } catch {
    return emptyStore();
  }
}

/** 保存できたら true（容量オーバーなどは false） */
export function save(s: Store): boolean {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(s));
    return true;
  } catch {
    return false;
  }
}

export function backupJson(s: Store): string {
  return JSON.stringify({ app: 'petto', exportedAt: new Date().toISOString(), ...s }, null, 1);
}

/** バックアップの読み込み。取り込めなければ理由の文字列 */
export function parseBackup(text: string): Store | string {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return 'JSON として読めませんでした。Petto で書き出したバックアップのファイルを選んでください。';
  }
  const s = normalize(raw);
  return s ?? 'Petto のバックアップの形ではありませんでした。';
}

/** CSV の 1 マス（数式として動かないように先頭の = + - @ を無害化） */
export function csvCell(v: string | number): string {
  let s = String(v);
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export const csvLines = (rows: (string | number)[][]) => '﻿' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
