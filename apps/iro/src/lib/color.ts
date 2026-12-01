/**
 * 色空間の変換（sRGB・HEX・HSL・HSV・CMYK・OKLab・OKLCH）と、文字列の読み取り・書き出し。
 * DOM に触れない純粋な関数だけ。RGB は 0〜255 の実数（丸めは書き出すときだけ）。
 */

export type Rgb = { r: number; g: number; b: number };
export type Hsl = { h: number; s: number; l: number };
export type Hsv = { h: number; s: number; v: number };
export type Cmyk = { c: number; m: number; y: number; k: number };
export type Oklab = { L: number; a: number; b: number };
export type Oklch = { L: number; C: number; h: number };

const clamp = (x: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
const clamp255 = (x: number) => Math.min(255, Math.max(0, x));
/** 色相を 0〜360 未満にそろえる */
export const normHue = (h: number) => ((h % 360) + 360) % 360;
const round = (x: number, d = 0) => {
  const f = 10 ** d;
  const v = Math.round(x * f) / f;
  return Object.is(v, -0) ? 0 : v;
};

// ---------- HEX ----------
export function rgbToHex({ r, g, b }: Rgb): string {
  const h = (x: number) => Math.round(clamp255(x)).toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`;
}

/** #rgb・#rgba・#rrggbb・#rrggbbaa（# なしも可）。透明度は無視して RGB だけ返す */
export function hexToRgb(hex: string): Rgb | null {
  let s = hex.trim().replace(/^#/, '');
  if (!/^([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(s)) return null;
  if (s.length <= 4) s = s.slice(0, 3).replace(/./g, (c) => c + c);
  return { r: parseInt(s.slice(0, 2), 16), g: parseInt(s.slice(2, 4), 16), b: parseInt(s.slice(4, 6), 16) };
}

/** HEX を #rrggbb（小文字）にそろえる。読めなければ null */
export function normHex(hex: string): string | null {
  const c = hexToRgb(hex);
  return c ? rgbToHex(c) : null;
}

// ---------- HSL / HSV ----------
export function rgbToHsl({ r, g, b }: Rgb): Hsl {
  const R = r / 255, G = g / 255, B = b / 255;
  const max = Math.max(R, G, B), min = Math.min(R, G, B);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0, l: l * 100 };
  const s = d / (1 - Math.abs(2 * l - 1));
  let h: number;
  if (max === R) h = ((G - B) / d) % 6;
  else if (max === G) h = (B - R) / d + 2;
  else h = (R - G) / d + 4;
  return { h: normHue(h * 60), s: clamp(s) * 100, l: l * 100 };
}

export function hslToRgb({ h, s, l }: Hsl): Rgb {
  const S = clamp(s / 100), L = clamp(l / 100);
  const C = (1 - Math.abs(2 * L - 1)) * S;
  const H = normHue(h) / 60;
  const X = C * (1 - Math.abs((H % 2) - 1));
  const [r1, g1, b1] = H < 1 ? [C, X, 0] : H < 2 ? [X, C, 0] : H < 3 ? [0, C, X] : H < 4 ? [0, X, C] : H < 5 ? [X, 0, C] : [C, 0, X];
  const m = L - C / 2;
  return { r: (r1 + m) * 255, g: (g1 + m) * 255, b: (b1 + m) * 255 };
}

export function rgbToHsv({ r, g, b }: Rgb): Hsv {
  const R = r / 255, G = g / 255, B = b / 255;
  const max = Math.max(R, G, B), min = Math.min(R, G, B);
  const d = max - min;
  const { h } = rgbToHsl({ r, g, b });
  return { h: d === 0 ? 0 : h, s: max === 0 ? 0 : (d / max) * 100, v: max * 100 };
}

export function hsvToRgb({ h, s, v }: Hsv): Rgb {
  const S = clamp(s / 100), V = clamp(v / 100);
  const L = V * (1 - S / 2);
  const SL = L === 0 || L === 1 ? 0 : (V - L) / Math.min(L, 1 - L);
  return hslToRgb({ h, s: SL * 100, l: L * 100 });
}

// ---------- CMYK（印刷向けの単純な近似。ICC プロファイルは使わない） ----------
export function rgbToCmyk({ r, g, b }: Rgb): Cmyk {
  const R = clamp(r / 255), G = clamp(g / 255), B = clamp(b / 255);
  const k = 1 - Math.max(R, G, B);
  if (k >= 1) return { c: 0, m: 0, y: 0, k: 100 };
  return { c: ((1 - R - k) / (1 - k)) * 100, m: ((1 - G - k) / (1 - k)) * 100, y: ((1 - B - k) / (1 - k)) * 100, k: k * 100 };
}

export function cmykToRgb({ c, m, y, k }: Cmyk): Rgb {
  const K = clamp(k / 100);
  return { r: 255 * (1 - clamp(c / 100)) * (1 - K), g: 255 * (1 - clamp(m / 100)) * (1 - K), b: 255 * (1 - clamp(y / 100)) * (1 - K) };
}

// ---------- 線形 RGB・相対輝度 ----------
export const toLinear = (c8: number) => {
  const c = c8 / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
export const fromLinear = (x: number) => 255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * Math.sign(x) * Math.abs(x) ** (1 / 2.4) - 0.055);

// ---------- OKLab / OKLCH（Björn Ottosson, 2020） ----------
export function rgbToOklab({ r, g, b }: Rgb): Oklab {
  const R = toLinear(r), G = toLinear(g), B = toLinear(b);
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return {
    L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  };
}

/** OKLab → 線形 sRGB（範囲外もそのまま返す） */
function oklabToLinear({ L, a, b }: Oklab): [number, number, number] {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
}

export function oklabToRgb(c: Oklab): Rgb {
  const [r, g, b] = oklabToLinear(c);
  return { r: clamp255(fromLinear(r)), g: clamp255(fromLinear(g)), b: clamp255(fromLinear(b)) };
}

export function oklabToOklch({ L, a, b }: Oklab): Oklch {
  const C = Math.hypot(a, b);
  return { L, C, h: C < 1e-4 ? 0 : normHue((Math.atan2(b, a) * 180) / Math.PI) };
}

export function oklchToOklab({ L, C, h }: Oklch): Oklab {
  const r = (h * Math.PI) / 180;
  return { L, a: C * Math.cos(r), b: C * Math.sin(r) };
}

export const rgbToOklch = (c: Rgb) => oklabToOklch(rgbToOklab(c));

const inGamut = (lin: [number, number, number], eps = 1e-6) => lin.every((x) => x >= -eps && x <= 1 + eps);

/** OKLCH の色が sRGB で表せるか */
export function oklchInGamut(c: Oklch): boolean {
  return inGamut(oklabToLinear(oklchToOklab(c)));
}

/**
 * OKLCH → sRGB。表せない色は、明度と色相を保ったまま彩度（C）を下げて収める（CSS Color 4 の gamut mapping の考え方）。
 * はみ出しがごくわずか（ΔE OK 0.02 未満）なら、そのまま切り詰める。
 */
export function oklchToRgb(c: Oklch): Rgb {
  const L = clamp(c.L);
  if (L >= 1) return { r: 255, g: 255, b: 255 };
  if (L <= 0) return { r: 0, g: 0, b: 0 };
  const JND = 0.02;
  const clipLab = (x: Oklch): Oklab => {
    const [r, g, b] = oklabToLinear(oklchToOklab(x)).map((v) => clamp(v));
    return rgbToOklab({ r: fromLinear(r), g: fromLinear(g), b: fromLinear(b) });
  };
  const dist = (x: Oklch) => {
    const a = oklchToOklab(x), b = clipLab(x);
    return Math.hypot(a.L - b.L, a.a - b.a, a.b - b.b);
  };
  const C = Math.max(0, c.C);
  let target: Oklch = { L, C, h: c.h };
  if (!oklchInGamut(target) && dist(target) >= JND) {
    let lo = 0, hi = C;
    while (hi - lo > 1e-5) {
      const mid = (lo + hi) / 2;
      const m = { L, C: mid, h: c.h };
      if (oklchInGamut(m) || dist(m) < JND) lo = mid;
      else hi = mid;
    }
    target = { L, C: lo, h: c.h };
  }
  return oklabToRgb(oklchToOklab(target));
}

/** OKLab の距離（ΔE OK）。色の近さの目安 */
export function deltaE(a: Rgb, b: Rgb): number {
  const x = rgbToOklab(a), y = rgbToOklab(b);
  return Math.hypot(x.L - y.L, x.a - y.a, x.b - y.b);
}

// ---------- 書き出し ----------
export type Format = 'hex' | 'rgb' | 'hsl' | 'hsv' | 'cmyk' | 'oklch';
export const FORMATS: Format[] = ['hex', 'rgb', 'hsl', 'hsv', 'cmyk', 'oklch'];
export const FORMAT_LABEL: Record<Format, string> = { hex: 'HEX', rgb: 'RGB', hsl: 'HSL', hsv: 'HSV（HSB）', cmyk: 'CMYK（近似）', oklch: 'OKLCH' };

export function formatColor(c: Rgb, f: Format): string {
  switch (f) {
    case 'hex':
      return rgbToHex(c);
    case 'rgb':
      return `rgb(${round(c.r)}, ${round(c.g)}, ${round(c.b)})`;
    case 'hsl': {
      const x = rgbToHsl(c);
      return `hsl(${round(x.h)}, ${round(x.s)}%, ${round(x.l)}%)`;
    }
    case 'hsv': {
      const x = rgbToHsv(c);
      return `hsv(${round(x.h)}, ${round(x.s)}%, ${round(x.v)}%)`;
    }
    case 'cmyk': {
      const x = rgbToCmyk(c);
      return `cmyk(${round(x.c)}%, ${round(x.m)}%, ${round(x.y)}%, ${round(x.k)}%)`;
    }
    case 'oklch': {
      const x = rgbToOklch(c);
      return `oklch(${round(x.L * 100, 2)}% ${round(x.C, 4)} ${round(x.h, 2)})`;
    }
  }
}

// ---------- 読み取り ----------
const NUM = String.raw`[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?`;
function nums(body: string): { v: number; pct: boolean }[] | null {
  const parts = body
    .replace(/\//g, ' ')
    .split(/[\s,]+/)
    .filter(Boolean);
  const out: { v: number; pct: boolean }[] = [];
  for (const p of parts) {
    const m = new RegExp(`^(${NUM})(%|deg)?$`, 'i').exec(p);
    if (!m) return null;
    out.push({ v: parseFloat(m[1]), pct: m[2] === '%' });
  }
  return out;
}

export type NameResolver = (name: string) => string | null;

/**
 * いろいろな書き方の色を読む: #hex・hex・rgb()・rgba()・hsl()・hsv()/hsb()・cmyk()・oklch()・
 * 「255, 0, 0」のような 3 つの数・色の名前（resolver で HEX に）。読めなければ null。
 */
export function parseColor(input: string, resolver?: NameResolver): Rgb | null {
  const s = input.normalize('NFKC').trim().toLowerCase().replace(/[（）]/g, (c) => (c === '（' ? '(' : ')')).replace(/，/g, ',').replace(/＃/g, '#');
  if (!s) return null;
  if (s.startsWith('#')) return hexToRgb(s);
  if (/^[0-9a-f]{6}([0-9a-f]{2})?$/.test(s) || (/^[0-9a-f]{3}$/.test(s) && /[a-f]/.test(s))) return hexToRgb(s);
  const fn = /^([a-z]+)\s*\((.*)\)$/.exec(s);
  if (fn) {
    const name = fn[1];
    const n = nums(fn[2]);
    if (!n || n.length < 3) return null;
    const v = n.map((x) => x.v);
    if (name === 'rgb' || name === 'rgba') {
      const ch = n.slice(0, 3).map((x) => (x.pct ? (x.v / 100) * 255 : x.v));
      if (ch.some((x) => x < 0 || x > 255)) return null;
      return { r: ch[0], g: ch[1], b: ch[2] };
    }
    if (name === 'hsl' || name === 'hsla') return hslToRgb({ h: v[0], s: clamp(v[1], 0, 100), l: clamp(v[2], 0, 100) });
    if (name === 'hsv' || name === 'hsb') return hsvToRgb({ h: v[0], s: clamp(v[1], 0, 100), v: clamp(v[2], 0, 100) });
    if (name === 'cmyk') {
      if (n.length < 4) return null;
      // 0〜1 で書かれていたら % とみなす
      const scale = n.slice(0, 4).every((x) => !x.pct && x.v <= 1) ? 100 : 1;
      return cmykToRgb({ c: v[0] * scale, m: v[1] * scale, y: v[2] * scale, k: v[3] * scale });
    }
    if (name === 'oklch') {
      const L = n[0].pct || n[0].v > 1 ? n[0].v / 100 : n[0].v;
      const C = n[1].pct ? (n[1].v / 100) * 0.4 : n[1].v;
      return oklchToRgb({ L, C, h: v[2] });
    }
    return null;
  }
  // 「255 0 0」「255,0,0」
  const bare = nums(s);
  if (bare && bare.length === 3 && bare.every((x) => !x.pct && x.v >= 0 && x.v <= 255)) return { r: bare[0].v, g: bare[1].v, b: bare[2].v };
  if (resolver) {
    const h = resolver(input.trim());
    if (h) return hexToRgb(h);
  }
  return null;
}

/** 文字色を決めるための目安: 白黒どちらの文字が読みやすいか（コントラスト比で比較） */
export function relativeLuminance({ r, g, b }: Rgb): number {
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

/** ランダムな色（見やすい範囲: 彩度と明度を中ほどに） */
export function randomColor(rand: () => number = Math.random): Rgb {
  return hslToRgb({ h: rand() * 360, s: 45 + rand() * 45, l: 35 + rand() * 35 });
}

export function mix(a: Rgb, b: Rgb, t: number): Rgb {
  return { r: a.r + (b.r - a.r) * t, g: a.g + (b.g - a.g) * t, b: a.b + (b.b - a.b) * t };
}
