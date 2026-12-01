/**
 * アプリ全体の状態の形・既定値・壊れた値の修復と、共有 URL（?t=3m など）の読み書き。
 * DOM に触れない。
 */
import { EMPTY_SW, STOPPED, defaultTimerName, type Run, type SoundId, type Stopwatch, type SwRecord, type Timer } from './clockwork.ts';
import { MAX_DURATION, MIN, SEC, formatShort, parseDuration } from './duration.ts';
import { DEFAULT_PLAN, PRESETS, sanitizePlan, type Plan, type PresetId } from './interval.ts';
import type { Scheme } from './present.ts';
import { SOUND_CHOICES } from './sounds.ts';
import { CHIME_EVERY, DEFAULT_CITIES, cityById } from './zones.ts';

export type View = 'timer' | 'stopwatch' | 'interval' | 'present' | 'clock' | 'settings';
export const VIEWS: View[] = ['timer', 'stopwatch', 'interval', 'present', 'clock', 'settings'];
export const VIEW_NAMES: Record<View, string> = { timer: 'タイマー', stopwatch: 'ストップウォッチ', interval: 'インターバル', present: 'プレゼン', clock: '時計', settings: '設定' };
export const VIEW_SHORT: Record<View, string> = { timer: 'タイマー', stopwatch: 'ストップ​ウォッチ', interval: 'インター​バル', present: 'プレゼン', clock: '時計', settings: '設定' };

export type Theme = 'system' | 'light' | 'dark';

export type Settings = {
  theme: Theme;
  sound: SoundId;
  /** 0〜1 */
  volume: number;
  /** 終了音を鳴らす長さ（秒、0 は 1 回） */
  alarmLen: number;
  notify: boolean;
  wakeLock: boolean;
  vibrate: boolean;
  /** タブのタイトルに残り時間 */
  titleTime: boolean;
  /** 時計を 12 時間制で */
  h12: boolean;
};

export const DEFAULT_SETTINGS: Settings = { theme: 'system', sound: 'beep', volume: 0.7, alarmLen: 15, notify: false, wakeLock: true, vibrate: true, titleTime: true, h12: false };

export type IntervalState = { plan: Plan; preset: PresetId | 'custom'; run: Run; countdown: boolean };
export type PresState = { dur: number; yellow: number; red: number; run: Run; scheme: Scheme; yellowBell: boolean; oneMin: boolean; endBell: boolean };
export type ClockState = { cities: string[]; chime: number; chimeSound: boolean };
export type Fav = { id: string; name: string; dur: number; sound: SoundId };

export type AppState = {
  view: View;
  timers: Timer[];
  sw: Stopwatch;
  records: SwRecord[];
  iv: IntervalState;
  pres: PresState;
  clock: ClockState;
  favs: Fav[];
};

export const DEFAULT_PRES: PresState = { dur: 10 * MIN, yellow: 3 * MIN, red: MIN, run: STOPPED, scheme: 'standard', yellowBell: true, oneMin: true, endBell: true };
export const DEFAULT_IV: IntervalState = { plan: DEFAULT_PLAN, preset: 'tabata', run: STOPPED, countdown: true };
export const DEFAULT_CLOCK: ClockState = { cities: DEFAULT_CITIES, chime: 0, chimeSound: true };

export const DEFAULT_STATE: AppState = { view: 'timer', timers: [], sw: EMPTY_SW, records: [], iv: DEFAULT_IV, pres: DEFAULT_PRES, clock: DEFAULT_CLOCK, favs: [] };

/** 最初に並べるワンタップのプリセット */
export const PRESET_TIMERS = [1, 3, 5, 10, 15, 30, 60].map((m) => m * MIN);

export const MAX_TIMERS = 12;

// ---- 修復 ----

const obj = (x: unknown): Record<string, unknown> => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, unknown>) : {});
const num = (x: unknown, def: number, min = -Infinity, max = Infinity) => (typeof x === 'number' && Number.isFinite(x) ? Math.min(max, Math.max(min, x)) : def);
const bool = (x: unknown, def: boolean) => (typeof x === 'boolean' ? x : def);
const str = (x: unknown, def: string, max = 40) => (typeof x === 'string' ? x.slice(0, max) : def);

export const isSound = (x: unknown): x is SoundId => typeof x === 'string' && (SOUND_CHOICES as string[]).includes(x);

export function sanitizeRun(x: unknown): Run {
  const o = obj(x);
  const acc = num(o.acc, 0, 0, 200 * 3600 * 1000);
  const at = typeof o.at === 'number' && Number.isFinite(o.at) && o.at > 0 ? o.at : null;
  return { acc, at };
}

export function sanitizeSettings(x: unknown): Settings {
  const o = obj(x);
  return {
    theme: o.theme === 'light' || o.theme === 'dark' ? o.theme : 'system',
    sound: isSound(o.sound) ? o.sound : DEFAULT_SETTINGS.sound,
    volume: num(o.volume, DEFAULT_SETTINGS.volume, 0, 1),
    alarmLen: [0, 5, 15, 30, 60].includes(o.alarmLen as number) ? (o.alarmLen as number) : DEFAULT_SETTINGS.alarmLen,
    notify: bool(o.notify, false),
    wakeLock: bool(o.wakeLock, true),
    vibrate: bool(o.vibrate, true),
    titleTime: bool(o.titleTime, true),
    h12: bool(o.h12, false),
  };
}

export function sanitizeTimer(x: unknown): Timer | null {
  const o = obj(x);
  const dur = num(o.dur, 0, 0, 100 * 3600 * 1000);
  if (dur < SEC || typeof o.id !== 'string') return null;
  return { id: o.id.slice(0, 40), name: str(o.name, defaultTimerName(dur)), dur, run: sanitizeRun(o.run), sound: isSound(o.sound) ? o.sound : 'beep' };
}

export function sanitizeState(x: unknown): AppState {
  const o = obj(x);
  const iv = obj(o.iv);
  const pres = obj(o.pres);
  const clock = obj(o.clock);
  const sw = obj(o.sw);
  const presDur = num(pres.dur, DEFAULT_PRES.dur, SEC, MAX_DURATION);
  const scheme = ['standard', 'board', 'projector', 'white'].includes(pres.scheme as string) ? (pres.scheme as Scheme) : 'standard';
  const records = Array.isArray(o.records) ? o.records : [];
  return {
    view: VIEWS.includes(o.view as View) ? (o.view as View) : 'timer',
    timers: (Array.isArray(o.timers) ? o.timers : []).map(sanitizeTimer).filter((t): t is Timer => !!t).slice(0, MAX_TIMERS),
    sw: { run: sanitizeRun(sw.run), laps: (Array.isArray(sw.laps) ? sw.laps : []).filter((n): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0).slice(-999) },
    records: records
      .map((r) => obj(r))
      .filter((r) => typeof r.id === 'string' && typeof r.total === 'number')
      .map((r) => ({ id: String(r.id), name: str(r.name, '記録'), at: num(r.at, 0), total: num(r.total, 0, 0), laps: (Array.isArray(r.laps) ? r.laps : []).filter((n): n is number => typeof n === 'number' && Number.isFinite(n)) }))
      .slice(0, 50),
    iv: {
      plan: sanitizePlan(iv.plan),
      preset: iv.preset === 'custom' ? 'custom' : (iv.preset as string) in PRESETS ? (iv.preset as PresetId) : DEFAULT_IV.preset,
      run: sanitizeRun(iv.run),
      countdown: bool(iv.countdown, true),
    },
    pres: {
      dur: presDur,
      yellow: num(pres.yellow, DEFAULT_PRES.yellow, 0, MAX_DURATION),
      red: num(pres.red, DEFAULT_PRES.red, 0, MAX_DURATION),
      run: sanitizeRun(pres.run),
      scheme,
      yellowBell: bool(pres.yellowBell, true),
      oneMin: bool(pres.oneMin, true),
      endBell: bool(pres.endBell, true),
    },
    clock: {
      cities: (Array.isArray(clock.cities) ? clock.cities : DEFAULT_CITIES).filter((c): c is string => typeof c === 'string' && !!cityById(c)).slice(0, 20),
      chime: (CHIME_EVERY as readonly number[]).includes(clock.chime as number) ? (clock.chime as number) : 0,
      chimeSound: bool(clock.chimeSound, true),
    },
    favs: (Array.isArray(o.favs) ? o.favs : [])
      .map((f) => obj(f))
      .filter((f) => typeof f.id === 'string' && typeof f.dur === 'number' && f.dur >= SEC && f.dur <= MAX_DURATION)
      .map((f) => ({ id: String(f.id), name: str(f.name, defaultTimerName(f.dur as number)), dur: f.dur as number, sound: isSound(f.sound) ? f.sound : 'beep' }))
      .slice(0, 20),
  };
}

// ---- 共有 URL（?t=3m の短い形） ----

/** URL から読んだ指示 */
export type Intent =
  | { view: 'timer'; dur?: number; name?: string; until?: string; sound?: SoundId }
  | { view: 'stopwatch' }
  | { view: 'interval'; plan?: Plan; preset?: PresetId }
  | { view: 'present'; dur?: number; yellow?: number; red?: number; scheme?: Scheme }
  | { view: 'clock'; section?: 'world' | 'jihou'; cities?: string[]; chime?: number }
  | { view: 'settings' };

const VIEW_ALIAS: Record<string, View> = {
  timer: 'timer',
  sw: 'stopwatch',
  stopwatch: 'stopwatch',
  iv: 'interval',
  interval: 'interval',
  pomo: 'interval',
  pres: 'present',
  present: 'present',
  clock: 'clock',
  world: 'clock',
  jihou: 'clock',
  settings: 'settings',
};

/** ?t=3m・?v=sw・?v=iv&w=20s&r=10s&x=8・?v=pres&t=10m&y=3m&rd=1m・?v=world&c=newyork,london・?v=jihou&j=30 */
export function parseQuery(search: string): Intent | null {
  const q = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const v = q.get('v') ?? '';
  const view = VIEW_ALIAS[v] ?? (q.has('t') || q.has('at') ? 'timer' : null);
  if (!view) return null;
  const dur = (k: string) => {
    const s = q.get(k);
    return s === null ? undefined : (parseDuration(s) ?? undefined);
  };
  const durOr0 = (k: string) => (q.get(k) === '0' ? 0 : dur(k));
  switch (view) {
    case 'timer': {
      const s = q.get('s');
      const at = q.get('at');
      return {
        view,
        dur: dur('t'),
        name: q.get('n')?.trim().slice(0, 40) || undefined,
        until: at && /^\d{1,2}:\d{2}$/.test(at) ? at : undefined,
        sound: isSound(s) ? s : undefined,
      };
    }
    case 'stopwatch':
    case 'settings':
      return { view };
    case 'interval': {
      const presetKey = (v === 'pomo' ? 'pomodoro' : q.get('preset')) as PresetId | null;
      const preset = presetKey && presetKey in PRESETS ? presetKey : undefined;
      const base = preset ? PRESETS[preset].plan : DEFAULT_PLAN;
      const keys = ['w', 'r', 'x', 'p', 'l', 'le', 'c'];
      if (!keys.some((k) => q.has(k))) return { view, preset };
      const rounds = Number(q.get('x'));
      const every = Number(q.get('le'));
      const plan = sanitizePlan({
        work: dur('w') ?? base.work,
        rest: durOr0('r') ?? base.rest,
        rounds: q.has('x') && Number.isInteger(rounds) ? rounds : base.rounds,
        prep: durOr0('p') ?? base.prep,
        longRest: durOr0('l') ?? base.longRest,
        longEvery: q.has('le') && Number.isInteger(every) ? every : base.longEvery,
        cool: durOr0('c') ?? base.cool,
      });
      return { view, plan };
    }
    case 'present': {
      const s = q.get('s');
      return {
        view,
        dur: dur('t'),
        yellow: durOr0('y'),
        red: durOr0('rd'),
        scheme: s === 'board' || s === 'projector' || s === 'white' || s === 'standard' ? s : undefined,
      };
    }
    case 'clock': {
      const cities = q.get('c')?.split(',').filter((c) => !!cityById(c)).slice(0, 20);
      const j = Number(q.get('j'));
      return {
        view,
        section: v === 'world' ? 'world' : v === 'jihou' ? 'jihou' : undefined,
        cities: cities && cities.length ? cities : undefined,
        chime: (CHIME_EVERY as readonly number[]).includes(j) ? j : undefined,
      };
    }
  }
  return null;
}

const enc = (s: string) => encodeURIComponent(s).replace(/%3A/gi, ':').replace(/%2C/gi, ',');

/** タイマーの共有 URL のクエリ（名前が既定のときは省く） */
export function timerQuery(t: Pick<Timer, 'dur' | 'name' | 'sound'>): string {
  const parts = [`t=${formatShort(t.dur)}`];
  if (t.name && t.name !== defaultTimerName(t.dur)) parts.push(`n=${enc(t.name)}`);
  if (t.sound !== 'beep') parts.push(`s=${t.sound}`);
  return `?${parts.join('&')}`;
}

export function intervalQuery(iv: Pick<IntervalState, 'plan' | 'preset'>): string {
  const p = iv.plan;
  if (iv.preset !== 'custom' && JSON.stringify(PRESETS[iv.preset].plan) === JSON.stringify(p)) return iv.preset === 'pomodoro' ? '?v=pomo' : `?v=iv&preset=${iv.preset}`;
  const d = (ms: number) => (ms === 0 ? '0' : formatShort(ms));
  const parts = [`v=iv`, `w=${d(p.work)}`, `r=${d(p.rest)}`, `x=${p.rounds}`, `p=${d(p.prep)}`];
  if (p.longRest && p.longEvery) parts.push(`l=${d(p.longRest)}`, `le=${p.longEvery}`);
  if (p.cool) parts.push(`c=${d(p.cool)}`);
  return `?${parts.join('&')}`;
}

export function presQuery(p: Pick<PresState, 'dur' | 'yellow' | 'red' | 'scheme'>): string {
  const d = (ms: number) => (ms === 0 ? '0' : formatShort(ms));
  const parts = [`v=pres`, `t=${d(p.dur)}`, `y=${d(p.yellow)}`, `rd=${d(p.red)}`];
  if (p.scheme !== 'standard') parts.push(`s=${p.scheme}`);
  return `?${parts.join('&')}`;
}

export function clockQuery(c: Pick<ClockState, 'cities' | 'chime'>, section: 'clock' | 'world' | 'jihou' = 'world'): string {
  const parts = [`v=${section}`];
  if (c.cities.length) parts.push(`c=${c.cities.join(',')}`);
  if (c.chime) parts.push(`j=${c.chime}`);
  return `?${parts.join('&')}`;
}

let seq = 0;
export const newId = (now = Date.now()) => `${now.toString(36)}${(seq++).toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;

/** 新しいタイマー（止まった状態） */
export function makeTimer(dur: number, opt: { name?: string; sound?: SoundId; now?: number } = {}): Timer {
  return { id: newId(opt.now), name: opt.name?.trim() || defaultTimerName(dur), dur, run: STOPPED, sound: opt.sound ?? 'beep' };
}
