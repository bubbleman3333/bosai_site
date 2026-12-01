/** 設定（ブラウザの localStorage に保存）。読み込んだ値は形を確かめてから使う。 */
import { DEFAULT_LAYOUT, PAPERS, type ImageLayout, type PaperId } from './paper.ts';
import { NUM_FORMATS, type NumFormat, type NumPos } from './place.ts';
import type { SplitMode } from './split.ts';

export type Theme = 'auto' | 'light' | 'dark';

export type NumberSettings = { on: boolean; pos: NumPos; format: NumFormat; start: number; size: number; margin: number; skipFirst: boolean; countSkipped: boolean };
export type WatermarkSettings = { on: boolean; text: string; size: number; opacity: number; angle: number; color: string; tile: boolean };
export type CompressLevel = 'off' | 'light' | 'medium' | 'strong';
export type ExportSettings = { format: 'png' | 'jpeg'; dpi: number; quality: number; target: 'all' | 'selected' };

export type Prefs = {
  theme: Theme;
  thumb: number;
  layout: ImageLayout;
  numbers: NumberSettings;
  watermark: WatermarkSettings;
  compress: CompressLevel;
  exportImg: ExportSettings;
  splitMode: SplitMode;
  splitEvery: number;
};

export const DEFAULT_PREFS: Prefs = {
  theme: 'auto',
  thumb: 150,
  layout: DEFAULT_LAYOUT,
  numbers: { on: false, pos: 'bottom-center', format: 'n', start: 1, size: 11, margin: 10, skipFirst: false, countSkipped: false },
  watermark: { on: false, text: '社外秘', size: 72, opacity: 0.18, angle: 45, color: '#d0312d', tile: false },
  compress: 'off',
  exportImg: { format: 'png', dpi: 150, quality: 0.85, target: 'all' },
  splitMode: 'every',
  splitEvery: 1,
};

export const KEY = 'tojiru:v1:prefs';

const num = (v: unknown, def: number, min: number, max: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : def);
const pick = <T extends string>(v: unknown, list: readonly T[], def: T): T => (list.includes(v as T) ? (v as T) : def);
const bool = (v: unknown, def: boolean) => (typeof v === 'boolean' ? v : def);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {});

export const PAPER_IDS: PaperId[] = [...PAPERS.map((p) => p.id), 'image'];
export const POSITIONS: NumPos[] = ['bottom-center', 'bottom-right', 'bottom-left', 'top-center', 'top-right', 'top-left'];
export const PER_PAGE = [1, 2, 4, 6, 9];
export const DPI_LIST = [72, 96, 150, 200, 300];

/** 保存されていた値（壊れていても）を、正しい形の設定にする */
export function sanitize(raw: unknown): Prefs {
  const r = obj(raw);
  const d = DEFAULT_PREFS;
  const l = obj(r.layout);
  const n = obj(r.numbers);
  const w = obj(r.watermark);
  const e = obj(r.exportImg);
  return {
    theme: pick(r.theme, ['auto', 'light', 'dark'] as const, d.theme),
    thumb: num(r.thumb, d.thumb, 90, 260),
    layout: {
      paper: pick(l.paper, PAPER_IDS, d.layout.paper),
      orientation: pick(l.orientation, ['auto', 'portrait', 'landscape'] as const, d.layout.orientation),
      margin: num(l.margin, d.layout.margin, 0, 50),
      perPage: PER_PAGE.includes(l.perPage as number) ? (l.perPage as number) : d.layout.perPage,
      gap: num(l.gap, d.layout.gap, 0, 30),
    },
    numbers: {
      on: bool(n.on, d.numbers.on),
      pos: pick(n.pos, POSITIONS, d.numbers.pos),
      format: pick(n.format, NUM_FORMATS.map((f) => f.id), d.numbers.format),
      start: Math.round(num(n.start, d.numbers.start, 0, 99999)),
      size: num(n.size, d.numbers.size, 6, 48),
      margin: num(n.margin, d.numbers.margin, 3, 40),
      skipFirst: bool(n.skipFirst, d.numbers.skipFirst),
      countSkipped: bool(n.countSkipped, d.numbers.countSkipped),
    },
    watermark: {
      on: bool(w.on, d.watermark.on),
      text: typeof w.text === 'string' ? w.text.slice(0, 60) : d.watermark.text,
      size: num(w.size, d.watermark.size, 12, 200),
      opacity: num(w.opacity, d.watermark.opacity, 0.05, 1),
      angle: num(w.angle, d.watermark.angle, -90, 90),
      color: typeof w.color === 'string' && /^#[0-9a-f]{6}$/i.test(w.color) ? w.color : d.watermark.color,
      tile: bool(w.tile, d.watermark.tile),
    },
    compress: pick(r.compress, ['off', 'light', 'medium', 'strong'] as const, d.compress),
    exportImg: {
      format: pick(e.format, ['png', 'jpeg'] as const, d.exportImg.format),
      dpi: DPI_LIST.includes(e.dpi as number) ? (e.dpi as number) : d.exportImg.dpi,
      quality: num(e.quality, d.exportImg.quality, 0.3, 1),
      target: pick(e.target, ['all', 'selected'] as const, d.exportImg.target),
    },
    splitMode: pick(r.splitMode, ['ranges', 'every', 'single', 'bookmarks', 'cut'] as const, d.splitMode),
    splitEvery: Math.round(num(r.splitEvery, d.splitEvery, 1, 9999)),
  };
}

export function loadPrefs(storage: Pick<Storage, 'getItem'> | undefined): Prefs {
  try {
    const s = storage?.getItem(KEY);
    return sanitize(s ? JSON.parse(s) : {});
  } catch {
    return sanitize({});
  }
}

export function savePrefs(storage: Pick<Storage, 'setItem'> | undefined, p: Prefs): void {
  try {
    storage?.setItem(KEY, JSON.stringify(p));
  } catch {
    /* 容量不足・プライベートモードでは保存しない */
  }
}

/** 軽量化の強さ → 画像の再圧縮の設定 */
export const COMPRESS: Record<Exclude<CompressLevel, 'off'>, { quality: number; maxSide: number; label: string }> = {
  light: { quality: 0.82, maxSide: 3000, label: '弱（画質優先）' },
  medium: { quality: 0.7, maxSide: 2000, label: '中（おすすめ）' },
  strong: { quality: 0.5, maxSide: 1400, label: '強（容量優先）' },
};
