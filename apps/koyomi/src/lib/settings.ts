/**
 * 設定（レイアウト・表示・デザイン・予定）の型・既定値・読み込みの検査・保存。
 * 保存先は端末のブラウザ（localStorage）だけ。外部には送らない。
 */
import { DEFAULT_MEMBERS, newId, type CalEvent, type Member, type Rule } from './events.ts';
import { LAYOUTS, PAPER_MM, type FontSize, type LayoutKind, type Orient, type Paper } from './layout.ts';
import { THEMES } from './themes.ts';

export const MIN_YEAR = 2026;
export const MAX_YEAR = 2028;

export type Settings = {
  v: 1;
  layout: LayoutKind;
  paper: Paper;
  orient: Orient;
  year: number;
  startMonth: number;
  /** 月の数（年間は 12 固定） */
  count: number;
  weekStart: 0 | 1;
  show: {
    holidays: boolean;
    rokuyou: boolean;
    wareki: boolean;
    weekNo: boolean;
    otherDays: boolean;
    kyureki: boolean;
    sekki: boolean;
    satColor: boolean;
    sunColor: boolean;
  };
  /** 月間のメモ欄 */
  memo: 'none' | 'bottom' | 'side';
  /** 週間の時間軸 */
  hours: { from: number; to: number };
  theme: string;
  mono: boolean;
  font: FontSize;
  title: string;
  cover: boolean;
  /** 卓上: A4 に 2 面＋折り目 */
  fold: boolean;
  /** 手帳: 穴位置のガイド */
  holes: boolean;
  events: CalEvent[];
  members: Member[];
};

export const DEFAULT_SETTINGS: Settings = {
  v: 1,
  layout: 'year',
  paper: 'A4',
  orient: 'portrait',
  year: 2027,
  startMonth: 1,
  count: 12,
  weekStart: 0,
  show: { holidays: true, rokuyou: false, wareki: true, weekNo: false, otherDays: true, kyureki: false, sekki: false, satColor: true, sunColor: true },
  memo: 'bottom',
  hours: { from: 7, to: 22 },
  theme: 'sumi',
  mono: false,
  font: 'm',
  title: '',
  cover: false,
  fold: false,
  holes: true,
  events: [],
  members: DEFAULT_MEMBERS,
};

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const int = (v: unknown, min: number, max: number, def: number) => (typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max ? v : def);
const bool = (v: unknown, def: boolean) => (typeof v === 'boolean' ? v : def);
const str = (v: unknown, def: string, max = 80) => (typeof v === 'string' ? v.slice(0, max) : def);

function cleanRule(v: unknown): Rule | null {
  if (!isObj(v)) return null;
  switch (v.kind) {
    case 'once':
      return typeof v.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v.date) ? { kind: 'once', date: v.date } : null;
    case 'yearly':
      return { kind: 'yearly', month: int(v.month, 1, 12, 1), day: int(v.day, 1, 31, 1) };
    case 'weekly':
      return { kind: 'weekly', weekdays: Array.isArray(v.weekdays) ? [...new Set(v.weekdays.filter((x) => Number.isInteger(x) && x >= 0 && x <= 6))] as number[] : [] };
    case 'nth':
      return {
        kind: 'nth',
        nths: Array.isArray(v.nths) ? ([...new Set(v.nths.filter((x) => Number.isInteger(x) && ((x >= 1 && x <= 5) || x === -1)))] as number[]) : [],
        weekday: int(v.weekday, 0, 6, 1),
      };
    case 'monthly':
      return { kind: 'monthly', day: int(v.day, 1, 31, 1) };
    case 'monthEnd':
      return { kind: 'monthEnd' };
  }
  return null;
}

/** 保存されていた値・読み込んだファイルを検査して、正しい設定にする（不正な値は既定値） */
export function sanitize(raw: unknown): Settings {
  const d = DEFAULT_SETTINGS;
  if (!isObj(raw)) return structuredClone(d);
  const layout = (LAYOUTS.some((l) => l.id === raw.layout) ? raw.layout : d.layout) as LayoutKind;
  const papers = LAYOUTS.find((l) => l.id === layout)!.papers;
  const paper = (typeof raw.paper === 'string' && raw.paper in PAPER_MM && papers.includes(raw.paper as Paper) ? raw.paper : papers[0]) as Paper;
  const sh = isObj(raw.show) ? raw.show : {};
  const show = Object.fromEntries(Object.entries(d.show).map(([k, v]) => [k, bool(sh[k], v)])) as Settings['show'];
  const members: Member[] = Array.isArray(raw.members)
    ? raw.members
        .slice(0, 8)
        .filter(isObj)
        .map((m, i) => ({ name: str(m.name, DEFAULT_MEMBERS[i]?.name ?? '', 12), color: typeof m.color === 'string' && /^#[0-9a-f]{6}$/i.test(m.color) ? m.color : (DEFAULT_MEMBERS[i]?.color ?? '#333333') }))
    : structuredClone(d.members);
  const events: CalEvent[] = Array.isArray(raw.events)
    ? raw.events
        .slice(0, 300)
        .filter(isObj)
        .flatMap((e) => {
          const rule = cleanRule(e.rule);
          if (!rule) return [];
          return [{ id: typeof e.id === 'string' && e.id ? e.id.slice(0, 20) : newId(), title: str(e.title, '', 40), rule, member: int(e.member, 0, Math.max(0, members.length - 1), 0), skipHolidays: bool(e.skipHolidays, false) }];
        })
    : [];
  const hr = isObj(raw.hours) ? raw.hours : {};
  const from = int(hr.from, 0, 22, d.hours.from);
  return {
    v: 1,
    layout,
    paper,
    orient: raw.orient === 'landscape' || raw.orient === 'portrait' ? raw.orient : LAYOUTS.find((l) => l.id === layout)!.orient,
    year: int(raw.year, MIN_YEAR, MAX_YEAR, d.year),
    startMonth: int(raw.startMonth, 1, 12, d.startMonth),
    count: int(raw.count, 1, 15, d.count),
    weekStart: raw.weekStart === 1 ? 1 : 0,
    show,
    memo: raw.memo === 'none' || raw.memo === 'side' || raw.memo === 'bottom' ? raw.memo : d.memo,
    hours: { from, to: int(hr.to, from + 2, 24, Math.max(from + 2, d.hours.to)) },
    theme: THEMES.some((t) => t.id === raw.theme) ? (raw.theme as string) : d.theme,
    mono: bool(raw.mono, d.mono),
    font: raw.font === 's' || raw.font === 'l' || raw.font === 'm' ? raw.font : d.font,
    title: str(raw.title, '', 40),
    cover: bool(raw.cover, d.cover),
    fold: bool(raw.fold, d.fold),
    holes: bool(raw.holes, d.holes),
    events,
    members: members.length ? members : structuredClone(d.members),
  };
}

export const STORE_KEY = 'koyomi:v1:settings';
export const SAVED_KEY = 'koyomi:v1:saved';
export const PHOTO_KEY = 'koyomi:v1:photo';
export const THEME_KEY = 'koyomi:theme';

export function load(): Settings | null {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    return raw ? sanitize(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function save(s: Settings): boolean {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(s));
    return true;
  } catch {
    return false;
  }
}

export type SavedItem = { name: string; at: number; settings: Settings };

export function loadSaved(): SavedItem[] {
  try {
    const raw = JSON.parse(localStorage.getItem(SAVED_KEY) ?? '[]') as unknown;
    if (!Array.isArray(raw)) return [];
    return raw.filter(isObj).slice(0, 20).map((x) => ({ name: str(x.name, '無題', 30), at: typeof x.at === 'number' ? x.at : 0, settings: sanitize(x.settings) }));
  } catch {
    return [];
  }
}

export function storeSaved(list: SavedItem[]): boolean {
  try {
    localStorage.setItem(SAVED_KEY, JSON.stringify(list.slice(0, 20)));
    return true;
  } catch {
    return false;
  }
}

/** ランディングごとの最初の設定（data-preset の JSON を既定値に重ねる） */
export function withPreset(base: Settings, preset: Partial<Settings> | null): Settings {
  if (!preset) return base;
  return sanitize({ ...base, ...preset, show: { ...base.show, ...(preset.show ?? {}) } });
}
