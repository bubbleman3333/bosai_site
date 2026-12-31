/** 途中経過・設定・記録の保存。この端末の localStorage だけを使う */
import type { Career } from '../sim/career.ts';
import { PEOPLE, PROJECTS, COMPANIES } from '../sim/people.ts';
import { END_IDS, NOTE_IDS, normalizeStory, type EndId, type NoteId, type Story } from '../sim/story.ts';
import type { Day, Pace } from '../sim/types.ts';

export type Save = { v: 1; career: Career; day: Day | null };
export type Settings = { pace: Pace; sound: boolean; flat: boolean; rush: boolean };
export type Records = { days: number; best: number; bestTitle: string; maxLv: number; maxMonth: number; notes: NoteId[]; ends: EndId[] };
const K = { story: 'genba:story', save: 'genba:save', settings: 'genba:settings', records: 'genba:records' };

function read(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}
function write(key: string, v: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {
    // 保存できない設定のブラウザでも、遊ぶことはできる
  }
}
const obj = (x: unknown): Record<string, unknown> => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, unknown>) : {});
const num = (x: unknown, d = 0) => (typeof x === 'number' && Number.isFinite(x) && x >= 0 ? x : d);

const list = <T extends string>(x: unknown, ok: T[]): T[] => (Array.isArray(x) ? ok.filter((k) => x.includes(k)) : []);

export function normalizeSettings(x: unknown): Settings {
  const o = obj(x);
  return { pace: o.pace === 'normal' || o.pace === 'busy' ? o.pace : 'calm', sound: o.sound !== false, flat: o.flat === true, rush: o.rush !== false };
}
export function normalizeRecords(x: unknown): Records {
  const o = obj(x);
  return { days: num(o.days), best: Math.min(100, num(o.best)), bestTitle: typeof o.bestTitle === 'string' ? o.bestTitle.slice(0, 40) : '', maxLv: num(o.maxLv), maxMonth: num(o.maxMonth), notes: list(o.notes, NOTE_IDS), ends: list(o.ends, END_IDS) };
}
/** 形の合わない保存データは使わない（はじめからになる） */
export function normalizeSave(x: unknown): Save | null {
  const o = obj(x);
  const c = obj(o.career);
  if (o.v !== 1 || c.v !== 1 || !(String(c.person) in PEOPLE) || !(String(c.project) in PROJECTS) || !(String(c.company) in COMPANIES)) return null;
  if (![c.month, c.xp, c.tanka, c.salary, c.savings, c.home].every((n) => typeof n === 'number' && Number.isFinite(n)) || !Array.isArray(c.history)) return null;
  if (![c.skills, c.trust, c.axes].every((v) => v && typeof v === 'object')) return null;
  const d = obj(o.day);
  const okDay = d.v === 1 && Array.isArray(d.tasks) && Array.isArray(d.msgs) && Array.isArray(d.plan) && typeof d.t === 'number' && d.project === c.project && d.month === c.month;
  return { v: 1, career: o.career as Career, day: okDay ? (o.day as Day) : null };
}
export const loadSave = () => normalizeSave(read(K.save));
export const saveGame = (s: Save) => write(K.save, s);
export const loadStory = () => normalizeStory(read(K.story));
export const saveStory = (s: Story) => write(K.story, s);
export const loadSettings = () => normalizeSettings(read(K.settings));
export const saveSettings = (s: Settings) => write(K.settings, s);
export const loadRecords = () => normalizeRecords(read(K.records));
export const saveRecords = (r: Records) => write(K.records, r);
export function clearAll(): void {
  try {
    localStorage.removeItem(K.story);
    localStorage.removeItem(K.save);
    localStorage.removeItem(K.records);
  } catch {
    // 使えないときは何もしない
  }
}
