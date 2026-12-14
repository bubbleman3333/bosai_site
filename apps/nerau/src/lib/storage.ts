/** 設定と記録の保存（この端末の localStorage だけ。外部には送らない）。 */
import type { Difficulty } from '../game/sim/defs.ts';

const PREFIX = 'nerau:';

export type Quality = 'low' | 'medium' | 'high' | 'ultra';

export type Settings = {
  /** マウス・スティックの感度（1 が標準） */
  sensitivity: number;
  invertY: boolean;
  /** 視野の広さ（縦の角度） */
  fov: number;
  quality: Quality | 'auto';
  master: number;
  music: number;
  sfx: number;
  /** 画面の揺れ・強い光をひかえる */
  reduceFlash: boolean;
  damageNumbers: boolean;
  difficulty: Difficulty;
};

export const DEFAULT_SETTINGS: Settings = {
  sensitivity: 1,
  invertY: false,
  fov: 74,
  quality: 'auto',
  master: 0.8,
  music: 0.7,
  sfx: 0.8,
  reduceFlash: false,
  damageNumbers: true,
  difficulty: 'normal',
};

export type RunRecord = { score: number; wave: number; kills: number; time: number; date: string };
export type Records = { best: Partial<Record<Difficulty, RunRecord>>; runs: number; kills: number };

const emptyRecords = (): Records => ({ best: {}, runs: 0, kills: 0 });

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // 保存できない環境（プライベートブラウズなど）でも遊べるようにする
  }
}

const num = (v: unknown, min: number, max: number, def: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : def);

/** 保存された値を、範囲に収めて読みこむ（壊れた値は既定に戻す） */
export function normalizeSettings(raw: unknown): Settings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const d = DEFAULT_SETTINGS;
  const quality = ['auto', 'low', 'medium', 'high', 'ultra'].includes(r.quality as string) ? (r.quality as Settings['quality']) : d.quality;
  const difficulty = ['easy', 'normal', 'hard'].includes(r.difficulty as string) ? (r.difficulty as Difficulty) : d.difficulty;
  return {
    sensitivity: num(r.sensitivity, 0.2, 3, d.sensitivity),
    invertY: r.invertY === true,
    fov: num(r.fov, 55, 95, d.fov),
    quality,
    master: num(r.master, 0, 1, d.master),
    music: num(r.music, 0, 1, d.music),
    sfx: num(r.sfx, 0, 1, d.sfx),
    reduceFlash: r.reduceFlash === true,
    damageNumbers: r.damageNumbers !== false,
    difficulty,
  };
}

export const loadSettings = (): Settings => normalizeSettings(read('settings'));
export const saveSettings = (s: Settings): void => write('settings', s);

export function normalizeRecords(raw: unknown): Records {
  const out = emptyRecords();
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  out.runs = num(r.runs, 0, 1e9, 0);
  out.kills = num(r.kills, 0, 1e12, 0);
  const best = (r.best && typeof r.best === 'object' ? r.best : {}) as Record<string, unknown>;
  for (const d of ['easy', 'normal', 'hard'] as const) {
    const b = best[d] as Record<string, unknown> | undefined;
    if (!b || typeof b !== 'object') continue;
    out.best[d] = { score: num(b.score, 0, 1e12, 0), wave: num(b.wave, 0, 1e6, 0), kills: num(b.kills, 0, 1e9, 0), time: num(b.time, 0, 1e9, 0), date: typeof b.date === 'string' ? b.date.slice(0, 10) : '' };
  }
  return out;
}

export const loadRecords = (): Records => normalizeRecords(read('records'));

/** 1 回の戦いの結果を記録する。自己ベストを更新したら true */
export function recordRun(difficulty: Difficulty, run: Omit<RunRecord, 'date'>, today: string): { records: Records; isBest: boolean } {
  const records = loadRecords();
  records.runs += 1;
  records.kills += run.kills;
  const prev = records.best[difficulty];
  const isBest = !prev || run.score > prev.score;
  if (isBest) records.best[difficulty] = { ...run, date: today };
  write('records', records);
  return { records, isBest };
}

export function clearRecords(): void {
  write('records', emptyRecords());
}

export const formatTime = (sec: number): string => {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
