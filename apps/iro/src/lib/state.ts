/**
 * 画面の状態・共有 URL・端末への保存。共有 URL は「#」より後ろに入れるので、ページを開いてもサーバーには届かない。
 */
import { normHex } from './color.ts';
import { SCHEMES, type Scheme } from './harmony.ts';
import { EXPORT_FORMATS, type ExportFormat, type Source } from './exporters.ts';

export type Tool = 'convert' | 'scheme' | 'gradation' | 'contrast' | 'cvd' | 'swatch' | 'image' | 'export';
export const TOOLS: Tool[] = ['convert', 'scheme', 'gradation', 'contrast', 'cvd', 'swatch', 'image', 'export'];
export const TOOL_LABEL: Record<Tool, string> = {
  convert: '変換',
  scheme: '配色',
  gradation: 'グラデーション',
  contrast: 'コントラスト',
  cvd: '色覚',
  swatch: '色見本',
  image: '画像から',
  export: '出力',
};
export const isTool = (x: unknown): x is Tool => typeof x === 'string' && (TOOLS as string[]).includes(x);

export type State = {
  hex: string;
  fg: string;
  bg: string;
  palette: string[];
  scheme: Scheme;
  gradTo: string;
  gradSteps: number;
  gradSpace: 'oklab' | 'srgb';
  exportFmt: ExportFormat;
  exportSource: Source;
  exportName: string;
};

export const PALETTE_MAX = 16;

export const DEFAULT_STATE: State = {
  hex: '#165e83',
  fg: '#1f1d1a',
  bg: '#f7f4ec',
  palette: ['#165e83', '#f8b500', '#d7003a', '#fbfaf5', '#2b2b2b'],
  scheme: 'complement',
  gradTo: '#f8b500',
  gradSteps: 7,
  gradSpace: 'oklab',
  exportFmt: 'css',
  exportSource: 'palette',
  exportName: 'brand',
};

const hexList = (x: unknown): string[] =>
  Array.isArray(x)
    ? x
        .map((v) => (typeof v === 'string' ? normHex(v) : null))
        .filter((v): v is string => !!v)
        .slice(0, PALETTE_MAX)
    : [];

/** 保存データ・共有データを安全な形にそろえる（壊れた値は既定に） */
export function sanitize(raw: unknown): State {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const hex = (k: keyof State) => (typeof o[k] === 'string' && normHex(o[k] as string)) || (DEFAULT_STATE[k] as string);
  const steps = Number(o.gradSteps);
  return {
    hex: hex('hex'),
    fg: hex('fg'),
    bg: hex('bg'),
    palette: Array.isArray(o.palette) ? hexList(o.palette) : DEFAULT_STATE.palette,
    scheme: (SCHEMES as string[]).includes(o.scheme as string) ? (o.scheme as Scheme) : DEFAULT_STATE.scheme,
    gradTo: hex('gradTo'),
    gradSteps: Number.isInteger(steps) && steps >= 2 && steps <= 20 ? steps : DEFAULT_STATE.gradSteps,
    gradSpace: o.gradSpace === 'srgb' ? 'srgb' : 'oklab',
    exportFmt: (EXPORT_FORMATS as string[]).includes(o.exportFmt as string) ? (o.exportFmt as ExportFormat) : DEFAULT_STATE.exportFmt,
    exportSource: o.exportSource === 'scale' ? 'scale' : 'palette',
    exportName: typeof o.exportName === 'string' ? o.exportName.slice(0, 40) : DEFAULT_STATE.exportName,
  };
}

// ---------- 共有 URL（#c=165e83&p=165e83-f8b500&fg=…&bg=…&t=contrast） ----------
const bare = (h: string) => h.replace(/^#/, '');

export function encodeShare(st: State, tool: Tool): string {
  const q = new URLSearchParams();
  q.set('c', bare(st.hex));
  if (st.palette.length) q.set('p', st.palette.map(bare).join('-'));
  if (tool === 'contrast' || tool === 'cvd') {
    q.set('fg', bare(st.fg));
    q.set('bg', bare(st.bg));
  }
  if (tool === 'scheme') q.set('s', st.scheme);
  if (tool === 'gradation') q.set('g', `${bare(st.gradTo)}-${st.gradSteps}`);
  q.set('t', tool);
  return q.toString();
}

/** location.hash を読む。色が 1 つも読めなければ null */
export function decodeShare(hash: string, base: State): { state: State; tool: Tool | null } | null {
  const h = hash.replace(/^#/, '');
  if (!h || !/(^|&)c=/.test(h)) return null;
  const q = new URLSearchParams(h);
  const c = normHex(q.get('c') ?? '');
  if (!c) return null;
  const st: State = { ...base, hex: c };
  const p = q.get('p');
  if (p) st.palette = hexList(p.split('-'));
  const fg = normHex(q.get('fg') ?? ''), bg = normHex(q.get('bg') ?? '');
  if (fg) st.fg = fg;
  if (bg) st.bg = bg;
  const s = q.get('s');
  if (s && (SCHEMES as string[]).includes(s)) st.scheme = s as Scheme;
  const g = q.get('g');
  if (g) {
    const [to, n] = g.split('-');
    const t = normHex(to ?? '');
    if (t) st.gradTo = t;
    const k = Number(n);
    if (Number.isInteger(k) && k >= 2 && k <= 20) st.gradSteps = k;
  }
  const t = q.get('t');
  return { state: st, tool: isTool(t) ? t : null };
}

// ---------- 端末への保存 ----------
const KEY = {
  state: 'iro:v1:state',
  prefs: 'iro:v1:prefs',
  history: 'iro:v1:history',
  favorites: 'iro:v1:favorites',
  palettes: 'iro:v1:palettes',
  theme: 'iro:theme',
};

function read<T>(k: string, fb: T): T {
  try {
    const v = localStorage.getItem(k);
    return v == null ? fb : (JSON.parse(v) as T);
  } catch {
    return fb;
  }
}
function write(k: string, v: unknown) {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* 容量不足・プライベートモードでも本体は動かす */
  }
}

export const loadState = (): State => sanitize(read(KEY.state, null));
export const saveState = (s: State) => write(KEY.state, s);

export type Prefs = { tool?: Tool };
export const loadPrefs = (): Prefs => {
  const p = read<Prefs>(KEY.prefs, {});
  return isTool(p?.tool) ? { tool: p.tool } : {};
};
export const savePrefs = (p: Prefs) => write(KEY.prefs, p);

export const HISTORY_MAX = 24;
export const loadHistory = (): string[] => hexList(read(KEY.history, [])).slice(0, HISTORY_MAX);
export const saveHistory = (h: string[]) => write(KEY.history, h.slice(0, HISTORY_MAX));
/** 最近の色の先頭に追加（重複は前に出す） */
export const pushHistory = (h: string[], hex: string) => [hex, ...h.filter((x) => x !== hex)].slice(0, HISTORY_MAX);

export const FAVORITES_MAX = 60;
export const loadFavorites = (): string[] => {
  const v = read<unknown>(KEY.favorites, []);
  return Array.isArray(v) ? v.map((x) => (typeof x === 'string' ? normHex(x) : null)).filter((x): x is string => !!x).slice(0, FAVORITES_MAX) : [];
};
export const saveFavorites = (f: string[]) => write(KEY.favorites, f.slice(0, FAVORITES_MAX));

export type SavedPalette = { id: string; name: string; colors: string[]; at: number };
export const loadPalettes = (): SavedPalette[] => {
  const v = read<unknown>(KEY.palettes, []);
  if (!Array.isArray(v)) return [];
  return v
    .filter((x) => x && typeof x === 'object')
    .map((x) => x as Record<string, unknown>)
    .map((x) => ({ id: String(x.id ?? ''), name: String(x.name ?? '').slice(0, 40), colors: hexList(x.colors), at: Number(x.at) || 0 }))
    .filter((x) => x.id && x.colors.length)
    .slice(0, 50);
};
export const savePalettes = (p: SavedPalette[]) => write(KEY.palettes, p.slice(0, 50));

export type Theme = 'auto' | 'light' | 'dark';
export const loadTheme = (): Theme => {
  try {
    const t = localStorage.getItem(KEY.theme);
    return t === 'light' || t === 'dark' ? t : 'auto';
  } catch {
    return 'auto';
  }
};
export function applyTheme(t: Theme) {
  try {
    if (t === 'auto') localStorage.removeItem(KEY.theme);
    else localStorage.setItem(KEY.theme, t);
  } catch {
    /* noop */
  }
  if (t === 'auto') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = t;
}
