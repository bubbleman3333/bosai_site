/**
 * 設定の保存（この端末のブラウザの localStorage だけ）。
 * 写真そのものは既定で保存しない。「写真もこの端末に保存する」をオンにしたときだけ、縮小した JPEG を保存する。
 */
import { NO_ADJUST, type Adjust } from './imageops.ts';
import { DEFAULT_LAYOUT, type LayoutOpts } from './layout.ts';
import type { Transform } from './transform.ts';

export const SETTINGS_KEY = 'shoumei:v1:settings';
export const PHOTO_KEY = 'shoumei:v1:photo';

export type CutStyle = 'marks' | 'frame' | 'none';
export type Extra = { spec: string; count: number };

export type Settings = {
  spec: string;
  custom: { w: number; h: number };
  paper: string;
  dpi: number;
  layout: LayoutOpts;
  cut: CutStyle;
  label: boolean;
  /** 0 = 入るだけ */
  count: number;
  extras: Extra[];
  bgColor: string;
  bgTol: number;
  format: 'jpeg' | 'png';
  theme: 'auto' | 'light' | 'dark';
  guides: boolean;
  savePhoto: boolean;
};

export const DEFAULT_SETTINGS: Settings = {
  spec: 'rirekisho',
  custom: { w: 30, h: 40 },
  paper: 'l',
  dpi: 300,
  layout: { ...DEFAULT_LAYOUT },
  cut: 'marks',
  label: true,
  count: 0,
  extras: [],
  bgColor: '#ffffff',
  bgTol: 28,
  format: 'jpeg',
  theme: 'auto',
  guides: true,
  savePhoto: false,
};

export const DPI_CHOICES = [300, 350, 400];

function read(key: string): unknown {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function write(key: string, v: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(v));
    return true;
  } catch {
    return false;
  }
}

/** 壊れた値・古い形の値でも、既定値で補って読む */
export function sanitizeSettings(raw: unknown): Settings {
  const s = raw && typeof raw === 'object' ? (raw as Partial<Settings>) : {};
  const d = DEFAULT_SETTINGS;
  const num = (v: unknown, def: number, min: number, max: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : def);
  const l = (s.layout && typeof s.layout === 'object' ? s.layout : {}) as Partial<LayoutOpts>;
  return {
    spec: typeof s.spec === 'string' ? s.spec : d.spec,
    custom: { w: num(s.custom?.w, d.custom.w, 10, 120), h: num(s.custom?.h, d.custom.h, 10, 120) },
    paper: typeof s.paper === 'string' ? s.paper : d.paper,
    dpi: DPI_CHOICES.includes(s.dpi as number) ? (s.dpi as number) : d.dpi,
    layout: {
      margin: num(l.margin, d.layout.margin, 0, 20),
      gap: num(l.gap, d.layout.gap, 0, 10),
      orientation: l.orientation === 'portrait' || l.orientation === 'landscape' ? l.orientation : 'auto',
      footer: 0,
    },
    cut: s.cut === 'frame' || s.cut === 'none' ? s.cut : 'marks',
    label: typeof s.label === 'boolean' ? s.label : d.label,
    count: Math.floor(num(s.count, 0, 0, 200)),
    extras: Array.isArray(s.extras)
      ? s.extras.filter((e): e is Extra => !!e && typeof e.spec === 'string' && typeof e.count === 'number').slice(0, 4).map((e) => ({ spec: e.spec, count: Math.min(50, Math.max(1, Math.floor(e.count))) }))
      : [],
    bgColor: typeof s.bgColor === 'string' && /^#[0-9a-f]{6}$/i.test(s.bgColor) ? s.bgColor : d.bgColor,
    bgTol: num(s.bgTol, d.bgTol, 0, 100),
    format: s.format === 'png' ? 'png' : 'jpeg',
    theme: s.theme === 'light' || s.theme === 'dark' ? s.theme : 'auto',
    guides: typeof s.guides === 'boolean' ? s.guides : true,
    savePhoto: s.savePhoto === true,
  };
}

export const loadSettings = (): Settings => sanitizeSettings(read(SETTINGS_KEY));
export const saveSettings = (s: Settings) => write(SETTINGS_KEY, s);

export type SavedPhoto = { dataUrl: string; transforms: Record<string, Transform>; adjust: Adjust; savedAt: number };

export function loadPhoto(): SavedPhoto | null {
  const v = read(PHOTO_KEY) as Partial<SavedPhoto> | null;
  if (!v || typeof v.dataUrl !== 'string' || !v.dataUrl.startsWith('data:image/')) return null;
  return { dataUrl: v.dataUrl, transforms: v.transforms && typeof v.transforms === 'object' ? v.transforms : {}, adjust: { ...NO_ADJUST, ...(v.adjust ?? {}) }, savedAt: v.savedAt ?? 0 };
}

export const savePhoto = (p: SavedPhoto) => write(PHOTO_KEY, p);

export function clearPhoto(): void {
  try {
    localStorage.removeItem(PHOTO_KEY);
  } catch {
    /* 無視 */
  }
}
