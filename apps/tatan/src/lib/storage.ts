/**
 * 端末のブラウザ（localStorage）への保存。サーバーへは何も送らない。
 * キーはすべて tatan:v1: で始まる。
 */
import type { KeyStats } from './session.ts';
import type { RecordItem } from './stats.ts';
import type { Layout } from './keyboard.ts';
import type { RomajiStyle } from './romaji.ts';

const P = 'tatan:v1:';
export const HISTORY_MAX = 500;

export type Theme = 'auto' | 'light' | 'dark';
export type FontSize = 's' | 'm' | 'l' | 'xl';

export type Settings = {
  sound: boolean;
  fontSize: FontSize;
  theme: Theme;
  layout: Layout;
  style: RomajiStyle;
  /** ガイドを自分の打ち方に合わせる */
  adapt: boolean;
  showRomaji: boolean;
  showKeyboard: boolean;
  /** 今日の目標（分） */
  goalMin: number;
};

export const DEFAULT_SETTINGS: Settings = {
  sound: true,
  fontSize: 'm',
  theme: 'auto',
  layout: 'jis',
  style: 'kunrei',
  adapt: true,
  showRomaji: true,
  showKeyboard: true,
  goalMin: 5,
};

export type Store = {
  settings: Settings;
  history: RecordItem[];
  keyStats: KeyStats;
  /** 日付 → 練習した時間（ms） */
  daily: Record<string, number>;
  learned: Record<string, string>;
  /** バッジ id → 取った時刻 */
  badges: Record<string, number>;
  custom: string;
};

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(P + key);
    if (!raw) return fallback;
    const v = JSON.parse(raw) as unknown;
    return v === null || v === undefined ? fallback : (v as T);
  } catch {
    return fallback;
  }
}

function write(key: string, v: unknown) {
  try {
    localStorage.setItem(P + key, JSON.stringify(v));
  } catch {
    /* 保存できなくても練習はできる */
  }
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

export function loadStore(): Store {
  const s = read<Partial<Settings>>('settings', {});
  const history = read<unknown>('history', []);
  return {
    settings: { ...DEFAULT_SETTINGS, ...(isObj(s) ? s : {}) },
    history: Array.isArray(history) ? (history.filter((r) => isObj(r) && typeof r.at === 'number' && typeof r.kpm === 'number') as RecordItem[]) : [],
    keyStats: isObj(read('keys', {})) ? read<KeyStats>('keys', {}) : {},
    daily: isObj(read('daily', {})) ? read<Record<string, number>>('daily', {}) : {},
    learned: isObj(read('learned', {})) ? read<Record<string, string>>('learned', {}) : {},
    badges: isObj(read('badges', {})) ? read<Record<string, number>>('badges', {}) : {},
    custom: typeof read('custom', '') === 'string' ? read<string>('custom', '') : '',
  };
}

export function saveSettings(s: Settings) {
  write('settings', s);
  try {
    if (s.theme === 'auto') localStorage.removeItem('tatan:theme');
    else localStorage.setItem('tatan:theme', s.theme);
  } catch {
    /* noop */
  }
}

export const saveHistory = (h: RecordItem[]) => write('history', h.slice(-HISTORY_MAX));
export const saveKeyStats = (k: KeyStats) => write('keys', k);
export const saveDaily = (d: Record<string, number>) => write('daily', d);
export const saveLearned = (l: Record<string, string>) => write('learned', l);
export const saveBadges = (b: Record<string, number>) => write('badges', b);
export const saveCustom = (c: string) => write('custom', c);

/** キーごとの集計を足す */
export function mergeKeyStats(a: KeyStats, b: KeyStats): KeyStats {
  const out: KeyStats = { ...a };
  for (const [k, [h, m]] of Object.entries(b)) {
    const [h0, m0] = out[k] ?? [0, 0];
    out[k] = [h0 + h, m0 + m];
  }
  return out;
}

/** 記録をすべて消す（設定は残す） */
export function clearRecords() {
  for (const k of ['history', 'keys', 'daily', 'badges', 'learned']) {
    try {
      localStorage.removeItem(P + k);
    } catch {
      /* noop */
    }
  }
}

/** 記録を JSON で書き出す（バックアップ） */
export function exportJson(s: Store): string {
  return JSON.stringify({ app: 'tatan', v: 1, history: s.history, keyStats: s.keyStats, daily: s.daily, badges: s.badges }, null, 2);
}
