/**
 * 設定と（オンにしたときだけ）生成履歴を端末のブラウザ（localStorage）に保存する。
 * 強度チェックに入れたパスワード・ハッシュやHMAC の入力・鍵は保存しない。
 */
import { DEFAULT_PASSPHRASE, DEFAULT_PASSWORD, DEFAULT_PIN, PRESETS, RANDOM_PRESETS, clampLength, type PassphraseOptions, type PasswordOptions, type PinOptions, type RandomFormat } from './password.ts';
import type { IdFormat, IdKind } from './ids.ts';
import type { OutFormat } from './hash.ts';

export const SETTINGS_KEY = 'kagi:v1:settings';
export const HISTORY_KEY = 'kagi:v1:history';
export const HISTORY_MAX = 100;

export const TOOLS = ['password', 'passphrase', 'pin', 'check', 'ids', 'random', 'hash', 'file', 'hmac', 'base64'] as const;
export type Tool = (typeof TOOLS)[number];
export const TOOL_LABEL: Record<Tool, string> = {
  password: 'パスワード',
  passphrase: 'パスフレーズ',
  pin: 'PIN',
  check: '強度チェック',
  ids: 'UUID・ULID',
  random: 'ランダム文字列',
  hash: 'ハッシュ',
  file: 'ファイル',
  hmac: 'HMAC',
  base64: 'Base64',
};
export const isTool = (x: unknown): x is Tool => typeof x === 'string' && (TOOLS as readonly string[]).includes(x);

export type Theme = 'auto' | 'light' | 'dark';

export type Settings = {
  theme: Theme;
  tool: Tool;
  pw: PasswordOptions;
  pwCount: number;
  phrase: PassphraseOptions;
  phraseCount: number;
  pin: PinOptions;
  pinCount: number;
  random: { fmt: RandomFormat; size: number; count: number; custom: string };
  ids: { kind: IdKind; count: number; fmt: IdFormat };
  hashOut: OutFormat;
  hmacAlgo: 'SHA-1' | 'SHA-256' | 'SHA-384' | 'SHA-512';
  /** コピーしてから何秒後にクリップボードを消すか（0 は消さない） */
  clipClear: number;
  /** 生成履歴を端末に保存する（既定オフ） */
  history: boolean;
  /** 生成したパスワードを伏せ字で表示する */
  mask: boolean;
};

export const DEFAULT_SETTINGS: Settings = {
  theme: 'auto',
  tool: 'password',
  pw: DEFAULT_PASSWORD,
  pwCount: 5,
  phrase: DEFAULT_PASSPHRASE,
  phraseCount: 5,
  pin: DEFAULT_PIN,
  pinCount: 5,
  random: { fmt: 'hex', size: 32, count: 5, custom: '' },
  ids: { kind: 'uuid4', count: 5, fmt: { upper: false, hyphen: true, braces: false } },
  hashOut: 'hex',
  hmacAlgo: 'SHA-256',
  clipClear: 0,
  history: false,
  mask: false,
};

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);

/** 型が合う値だけ取り込む（壊れた保存値・古い版の値で落ちないように） */
function merge<T>(base: T, raw: unknown): T {
  if (!isObj(base) || !isObj(raw)) return base;
  const out: Record<string, unknown> = { ...(base as Record<string, unknown>) };
  for (const [k, v] of Object.entries(base as Record<string, unknown>)) {
    const r = raw[k];
    if (r === undefined) continue;
    if (isObj(v)) out[k] = merge(v, r);
    else if (typeof r === typeof v) out[k] = r;
  }
  return out as T;
}

export function parseSettings(raw: unknown): Settings {
  const s = merge(DEFAULT_SETTINGS, raw);
  if (!isTool(s.tool)) s.tool = 'password';
  if (!['auto', 'light', 'dark'].includes(s.theme)) s.theme = 'auto';
  s.pw = { ...s.pw, length: clampLength(s.pw.length) };
  s.clipClear = [0, 15, 30, 60, 120].includes(s.clipClear) ? s.clipClear : 0;
  return s;
}

export function loadSettings(): Settings {
  try {
    return parseSettings(JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? 'null'));
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(s: Settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    /* 容量不足・プライベートモードでも動かす */
  }
}

export type HistoryItem = { v: string; kind: string; at: number };

export function loadHistory(): HistoryItem[] {
  try {
    const a = JSON.parse(localStorage.getItem(HISTORY_KEY) ?? '[]');
    return Array.isArray(a) ? a.filter((x) => isObj(x) && typeof x.v === 'string' && typeof x.kind === 'string' && typeof x.at === 'number').slice(0, HISTORY_MAX) : [];
  } catch {
    return [];
  }
}

export function pushHistory(list: HistoryItem[], items: string[], kind: string, at: number): HistoryItem[] {
  const add = items.map((v) => ({ v, kind, at }));
  return [...add, ...list].slice(0, HISTORY_MAX);
}

export function saveHistory(list: HistoryItem[]) {
  try {
    if (list.length) localStorage.setItem(HISTORY_KEY, JSON.stringify(list));
    else localStorage.removeItem(HISTORY_KEY);
  } catch {
    /* 無視 */
  }
}

export function applyTheme(t: Theme) {
  const el = document.documentElement;
  if (t === 'auto') delete el.dataset.theme;
  else el.dataset.theme = t;
}

/** ランダムな値を作る道具のうち、ランディングの指定（data-init）を設定に反映する */
export function applyInit(s: Settings, tool: string, init: string): Settings {
  const q = new URLSearchParams(init);
  const out = { ...s };
  if (tool === 'password') {
    const p = PRESETS.find((x) => x.id === q.get('preset'));
    if (p) out.pw = { ...s.pw, ...p.opts };
    const n = Number(q.get('count'));
    if (n >= 1 && n <= 500) out.pwCount = Math.floor(n);
  }
  if (tool === 'passphrase') {
    const l = q.get('list');
    if (l === 'romaji' || l === 'english' || l === 'mix') out.phrase = { ...s.phrase, list: l };
  }
  if (tool === 'random') {
    const p = RANDOM_PRESETS.find((x) => x.id === q.get('preset'));
    if (p) out.random = { ...s.random, fmt: p.fmt, size: p.size };
  }
  if (tool === 'ids') {
    const k = q.get('kind');
    if (k === 'uuid4' || k === 'uuid7' || k === 'ulid') out.ids = { ...s.ids, kind: k };
  }
  return out;
}
