/** 設定と保存（localStorage）。画像そのものは保存しない */
import type { OutFormat } from './format.ts';
import type { Preset } from './presets.ts';
import { DEFAULT_RENAME, type RenameRule } from './rename.ts';
import type { Resize } from './size.ts';

export type MetaMode = 'all' | 'gps' | 'keep';
export type Theme = 'system' | 'light' | 'dark';
export type TabId = 'compress' | 'resize' | 'crop' | 'format' | 'more';

export type Settings = {
  format: OutFormat;
  /** 画質 1〜100 */
  quality: number;
  targetOn: boolean;
  /** 目標サイズ（KB） */
  targetKB: number;
  /** 目標に届かないとき縮小してよいか */
  allowShrink: boolean;
  resize: Resize;
  /** 切り抜きの比率（'none'・'1:1'・'custom' など） */
  crop: string;
  cropW: number;
  cropH: number;
  /** 透明な部分を塗る色（JPEG など透明を保てない形式） */
  bg: string;
  meta: MetaMode;
  rename: RenameRule;
  presetId: string;
};

export type Prefs = { theme: Theme; tab: TabId };

export const DEFAULT_RESIZE: Resize = {
  mode: 'none',
  percent: 50,
  width: 1200,
  height: 1200,
  long: 1920,
  fit: 'contain',
  noEnlarge: true,
  printW: 3,
  printH: 4,
  dpi: 350,
};

export const DEFAULT_SETTINGS: Settings = {
  format: 'original',
  quality: 80,
  targetOn: false,
  targetKB: 200,
  allowShrink: true,
  resize: DEFAULT_RESIZE,
  crop: 'none',
  cropW: 4,
  cropH: 3,
  bg: '#ffffff',
  meta: 'all',
  rename: DEFAULT_RENAME,
  presetId: '',
};

export const DEFAULT_PREFS: Prefs = { theme: 'system', tab: 'compress' };

const KEY = 'chijimi:v1:settings';
const PREFS_KEY = 'chijimi:v1:prefs';
const SAVED_KEY = 'chijimi:v1:saved';
export const MAX_SAVED = 10;

const num = (v: unknown, d: number, lo: number, hi: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const oneOf = <T extends string>(v: unknown, list: readonly T[], d: T): T => (list.includes(v as T) ? (v as T) : d);

/** 保存データを検証して、足りない項目は既定値で埋める */
export function normalizeSettings(x: unknown): Settings {
  const o = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>;
  const r = (o.resize && typeof o.resize === 'object' ? o.resize : {}) as Record<string, unknown>;
  const n = (o.rename && typeof o.rename === 'object' ? o.rename : {}) as Record<string, unknown>;
  const d = DEFAULT_SETTINGS;
  return {
    format: oneOf(o.format, ['original', 'jpeg', 'png', 'webp', 'avif'] as const, d.format),
    quality: Math.round(num(o.quality, d.quality, 1, 100)),
    targetOn: typeof o.targetOn === 'boolean' ? o.targetOn : d.targetOn,
    targetKB: num(o.targetKB, d.targetKB, 5, 100_000),
    allowShrink: typeof o.allowShrink === 'boolean' ? o.allowShrink : d.allowShrink,
    resize: {
      mode: oneOf(r.mode, ['none', 'percent', 'width', 'height', 'long', 'short', 'box', 'print'] as const, d.resize.mode),
      percent: num(r.percent, d.resize.percent, 1, 1000),
      width: Math.round(num(r.width, d.resize.width, 1, 16384)),
      height: Math.round(num(r.height, d.resize.height, 1, 16384)),
      long: Math.round(num(r.long, d.resize.long, 1, 16384)),
      fit: oneOf(r.fit, ['contain', 'cover', 'stretch'] as const, d.resize.fit),
      noEnlarge: typeof r.noEnlarge === 'boolean' ? r.noEnlarge : d.resize.noEnlarge,
      printW: num(r.printW, d.resize.printW, 0.1, 200),
      printH: num(r.printH, d.resize.printH, 0.1, 200),
      dpi: Math.round(num(r.dpi, d.resize.dpi, 30, 1200)),
    },
    crop: typeof o.crop === 'string' && o.crop.length < 20 ? o.crop : d.crop,
    cropW: num(o.cropW, d.cropW, 0.01, 10000),
    cropH: num(o.cropH, d.cropH, 0.01, 10000),
    bg: typeof o.bg === 'string' && /^#[0-9a-f]{6}$/i.test(o.bg) ? o.bg : d.bg,
    meta: oneOf(o.meta, ['all', 'gps', 'keep'] as const, d.meta),
    rename: {
      template: typeof n.template === 'string' ? n.template.slice(0, 120) : d.rename.template,
      start: Math.round(num(n.start, d.rename.start, 0, 999999)),
      digits: Math.round(num(n.digits, d.rename.digits, 0, 8)),
      spaceToUnderscore: typeof n.spaceToUnderscore === 'boolean' ? n.spaceToUnderscore : d.rename.spaceToUnderscore,
      lowercase: typeof n.lowercase === 'boolean' ? n.lowercase : d.rename.lowercase,
    },
    presetId: typeof o.presetId === 'string' ? o.presetId : '',
  };
}

/** プリセットを設定に当てる（サイズ・切り抜き・形式・画質・目標サイズ） */
export function applyPreset(s: Settings, p: Preset): Settings {
  const next: Settings = { ...s, presetId: p.id, resize: { ...DEFAULT_RESIZE, ...s.resize, ...(p.resize ?? {}) } };
  if (p.resize && p.resize.mode !== 'none' && p.resize.mode !== 'print' && p.resize.noEnlarge === undefined) next.resize.noEnlarge = false;
  if (p.crop) next.crop = p.crop;
  else if (p.resize?.mode === 'box' || p.resize?.mode === 'print') next.crop = 'none';
  if (p.format) next.format = p.format;
  if (p.quality) next.quality = p.quality;
  if (p.targetKB !== undefined) {
    next.targetOn = p.targetKB !== null;
    if (p.targetKB !== null) next.targetKB = p.targetKB;
  }
  return next;
}

/** 切り抜きの比率（幅 / 高さ）。切り抜かないときは null */
export function cropRatioOf(s: Settings): number | null {
  if (s.crop === 'none') return null;
  if (s.crop === 'custom') return s.cropW > 0 && s.cropH > 0 ? s.cropW / s.cropH : null;
  const m = /^(\d+(?:\.\d+)?):(\d+(?:\.\d+)?)$/.exec(s.crop);
  return m ? Number(m[1]) / Number(m[2]) : null;
}

function read(key: string): unknown {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function write(key: string, v: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {
    /* 保存できない環境（プライベートブラウズなど）でも動かす */
  }
}

export const loadSettings = (): Settings => normalizeSettings(read(KEY));
export const saveSettings = (s: Settings) => write(KEY, s);

export function loadPrefs(): Prefs {
  const o = (read(PREFS_KEY) ?? {}) as Record<string, unknown>;
  return {
    theme: oneOf(o.theme, ['system', 'light', 'dark'] as const, DEFAULT_PREFS.theme),
    tab: oneOf(o.tab, ['compress', 'resize', 'crop', 'format', 'more'] as const, DEFAULT_PREFS.tab),
  };
}
export const savePrefs = (p: Prefs) => write(PREFS_KEY, p);

export type SavedSetting = { id: string; name: string; settings: Settings; savedAt: number };

export function loadSaved(): SavedSetting[] {
  const a = read(SAVED_KEY);
  if (!Array.isArray(a)) return [];
  return a
    .filter((x) => x && typeof x === 'object' && typeof x.name === 'string')
    .slice(0, MAX_SAVED)
    .map((x, i) => ({ id: typeof x.id === 'string' ? x.id : `s${i}`, name: String(x.name).slice(0, 40), settings: normalizeSettings(x.settings), savedAt: Number(x.savedAt) || 0 }));
}
export const saveSaved = (list: SavedSetting[]) => write(SAVED_KEY, list.slice(0, MAX_SAVED));
