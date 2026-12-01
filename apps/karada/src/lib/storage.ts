/**
 * 端末への保存（localStorage だけ。サーバーには送らない）。キーは karada:v1:*。
 * 体重の記録・基本情報・設定・今日の水分。CSV の書き出し・読み込みもここ。
 */
import { isNum, type Sex } from './body.ts';
import { isYmd } from './dates.ts';

export const KEYS = {
  profile: 'karada:v1:profile',
  log: 'karada:v1:log',
  settings: 'karada:v1:settings',
  water: 'karada:v1:water',
  theme: 'karada:theme',
} as const;

export type Profile = { sex: Sex; age: number | null; height: number | null; weight: number | null };
export const EMPTY_PROFILE: Profile = { sex: 'f', age: null, height: null, weight: null };

export type Entry = { date: string; weight: number; fat?: number; waist?: number; memo?: string };

export type Settings = { theme: 'auto' | 'light' | 'dark'; remember: boolean; goal: number | null };
export const DEFAULT_SETTINGS: Settings = { theme: 'auto', remember: true, goal: null };

export type WaterDay = { date: string; ml: number };

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, v: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {
    /* 容量超過・プライベートモードでも本体は動かす */
  }
}
function remove(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {
    /* */
  }
}

const numOrNull = (x: unknown) => (isNum(x) ? x : null);

export function loadProfile(): Profile {
  const p = read<Partial<Profile>>(KEYS.profile, {});
  return { sex: p.sex === 'm' ? 'm' : 'f', age: numOrNull(p.age), height: numOrNull(p.height), weight: numOrNull(p.weight) };
}
export const saveProfile = (p: Profile) => write(KEYS.profile, p);

export function loadSettings(): Settings {
  const s = read<Partial<Settings>>(KEYS.settings, {});
  return {
    theme: s.theme === 'light' || s.theme === 'dark' ? s.theme : 'auto',
    remember: s.remember !== false,
    goal: numOrNull(s.goal),
  };
}
export function saveSettings(s: Settings) {
  write(KEYS.settings, s);
  try {
    if (s.theme === 'auto') localStorage.removeItem(KEYS.theme);
    else localStorage.setItem(KEYS.theme, s.theme);
  } catch {
    /* */
  }
}

/** 記録を正しい形にそろえる（日付で 1 件、日付の昇順） */
export function normalizeLog(list: unknown): Entry[] {
  if (!Array.isArray(list)) return [];
  const map = new Map<string, Entry>();
  for (const x of list as Partial<Entry>[]) {
    if (!x || typeof x.date !== 'string' || !isYmd(x.date) || !isNum(x.weight) || x.weight <= 0 || x.weight > 500) continue;
    const e: Entry = { date: x.date, weight: x.weight };
    if (isNum(x.fat) && x.fat > 0 && x.fat < 80) e.fat = x.fat;
    if (isNum(x.waist) && x.waist > 0 && x.waist < 300) e.waist = x.waist;
    if (typeof x.memo === 'string' && x.memo.trim()) e.memo = x.memo.trim().slice(0, 200);
    map.set(e.date, e);
  }
  return [...map.values()].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

export const loadLog = () => normalizeLog(read(KEYS.log, []));
export const saveLog = (l: Entry[]) => write(KEYS.log, l);

/** 同じ日付があれば置きかえ */
export const upsert = (log: Entry[], e: Entry) => normalizeLog([...log.filter((x) => x.date !== e.date), e]);

export function loadWater(today: string): WaterDay {
  const w = read<Partial<WaterDay>>(KEYS.water, {});
  return w.date === today && isNum(w.ml) ? { date: today, ml: w.ml } : { date: today, ml: 0 };
}
export const saveWater = (w: WaterDay) => write(KEYS.water, w);

/** 端末に残した入力と記録をすべて消す */
export function clearAll() {
  for (const k of Object.values(KEYS)) remove(k);
}
export const clearProfile = () => remove(KEYS.profile);

/* ---------------- CSV ---------------- */

const CSV_HEAD = '日付,体重(kg),体脂肪率(%),腹囲(cm),メモ';

const csvCell = (s: string) => (/[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);

export function toCsv(log: Entry[]): string {
  const rows = log.map((e) => [e.date, String(e.weight), e.fat !== undefined ? String(e.fat) : '', e.waist !== undefined ? String(e.waist) : '', csvCell(e.memo ?? '')].join(','));
  // Excel で文字化けしないように BOM は書き出し時に付ける（ここでは本文だけ）
  return [CSV_HEAD, ...rows].join('\r\n') + '\r\n';
}

/** 1 行を分解（ダブルクォート対応の最小実装） */
function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) {
      if (c === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (c === '"') q = false;
      else cur += c;
    } else if (c === '"') q = true;
    else if (c === ',') {
      out.push(cur);
      cur = '';
    } else cur += c;
  }
  out.push(cur);
  return out;
}

/** CSV を読む。日付は 2026-12-01・2026/12/1 のどちらでもよい。読めない行は数えて飛ばす */
export function fromCsv(text: string): { entries: Entry[]; skipped: number } {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());
  const entries: Partial<Entry>[] = [];
  let skipped = 0;
  for (const line of lines) {
    const c = splitCsvLine(line).map((x) => x.trim());
    const dm = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(c[0] ?? '');
    if (!dm) {
      if (!/日付|date/i.test(c[0] ?? '')) skipped++;
      continue;
    }
    const date = `${dm[1]}-${dm[2].padStart(2, '0')}-${dm[3].padStart(2, '0')}`;
    const num = (s?: string) => (s && s !== '' && Number.isFinite(Number(s)) ? Number(s) : undefined);
    const weight = num(c[1]);
    if (!isYmd(date) || weight === undefined) {
      skipped++;
      continue;
    }
    entries.push({ date, weight, fat: num(c[2]), waist: num(c[3]), memo: c[4] || undefined });
  }
  const norm = normalizeLog(entries);
  return { entries: norm, skipped: skipped + (entries.length - norm.length) };
}

/* ---------------- 集計 ---------------- */

/** 直近 n 件の移動平均（記録のある日だけで平均） */
export function movingAvg(log: Entry[], n = 7): (number | null)[] {
  return log.map((_, i) => {
    if (i + 1 < Math.min(n, 3)) return null;
    const s = log.slice(Math.max(0, i - n + 1), i + 1);
    return s.reduce((a, e) => a + e.weight, 0) / s.length;
  });
}

/** 記録の中で、date 以前でいちばん新しいもの */
export function entryOnOrBefore(log: Entry[], date: string): Entry | null {
  let hit: Entry | null = null;
  for (const e of log) if (e.date <= date) hit = e;
  return hit;
}
