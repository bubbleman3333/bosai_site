/**
 * 配色（色相環の関係）と明度のグラデーション（Tailwind 風の 50〜950）。
 * 配色は HSL の色相を回す（デザインツールで一般的な方法）。グラデーションは見た目の明るさがそろう OKLCH で作る。
 */
import { hslToRgb, normHue, oklchToRgb, rgbToHex, rgbToHsl, rgbToOklch, type Rgb } from './color.ts';

export type Scheme = 'complement' | 'split' | 'analogous' | 'triad' | 'tetrad' | 'square' | 'mono';
export const SCHEMES: Scheme[] = ['complement', 'split', 'analogous', 'triad', 'tetrad', 'square', 'mono'];
export const SCHEME_LABEL: Record<Scheme, string> = {
  complement: '補色',
  split: '分裂補色',
  analogous: '類似色',
  triad: 'トライアド',
  tetrad: 'テトラッド',
  square: 'スクエア',
  mono: 'モノクロマティック',
};
export const SCHEME_NOTE: Record<Scheme, string> = {
  complement: '色相環の反対側（180°）。互いを引き立てる強い組み合わせ',
  split: '補色の両隣（150°・210°）。補色より穏やかで使いやすい',
  analogous: '隣り合う色（±30°）。まとまりがあり自然な印象',
  triad: '色相環を 3 等分（120° ずつ）。にぎやかでバランスがよい',
  tetrad: '長方形の 4 色（60°・180°・240°）。2 組の補色',
  square: '色相環を 4 等分（90° ずつ）。色数が多くても調和しやすい',
  mono: '同じ色相で明るさだけを変える。統一感が強い',
};

const rot = (c: Rgb, deg: number) => {
  const h = rgbToHsl(c);
  return hslToRgb({ ...h, h: normHue(h.h + deg) });
};

/** 基準色を先頭にした配色（HEX の配列） */
export function scheme(base: Rgb, kind: Scheme): string[] {
  const hex = (c: Rgb) => rgbToHex(c);
  switch (kind) {
    case 'complement':
      return [hex(base), hex(rot(base, 180))];
    case 'split':
      return [hex(base), hex(rot(base, 150)), hex(rot(base, 210))];
    case 'analogous':
      return [hex(base), hex(rot(base, -30)), hex(rot(base, 30))];
    case 'triad':
      return [hex(base), hex(rot(base, 120)), hex(rot(base, 240))];
    case 'tetrad':
      return [hex(base), hex(rot(base, 60)), hex(rot(base, 180)), hex(rot(base, 240))];
    case 'square':
      return [hex(base), hex(rot(base, 90)), hex(rot(base, 180)), hex(rot(base, 270))];
    case 'mono': {
      const h = rgbToHsl(base);
      const ls = [h.l, ...[0.3, 0.5, 0.7, 0.85].map((t) => (h.l > 50 ? h.l * (1 - t * 0.7) : h.l + (100 - h.l) * t * 0.8))];
      return ls.map((l) => hex(hslToRgb({ ...h, l })));
    }
  }
}

export const SCALE_STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const;
export type ScaleStep = (typeof SCALE_STEPS)[number];
/** 各段階の明るさ（OKLCH の L）と彩度の倍率。Tailwind CSS の既定パレットのおおよその傾向に合わせた */
const SCALE_L = [0.975, 0.94, 0.885, 0.81, 0.71, 0.63, 0.54, 0.46, 0.39, 0.33, 0.24];
const SCALE_C = [0.12, 0.25, 0.5, 0.75, 0.93, 1, 0.97, 0.88, 0.76, 0.64, 0.48];

export type ScaleItem = { step: ScaleStep; hex: string; base: boolean };

/**
 * 基準色から 50〜950 の 11 段階を作る。基準色は明るさが最も近い段階にそのまま入る。
 */
export function tailwindScale(base: Rgb): ScaleItem[] {
  const o = rgbToOklch(base);
  // 基準色の位置
  let bi = 0;
  SCALE_L.forEach((L, i) => {
    if (Math.abs(L - o.L) < Math.abs(SCALE_L[bi] - o.L)) bi = i;
  });
  const peakC = o.C / SCALE_C[bi];
  return SCALE_STEPS.map((step, i) => {
    if (i === bi) return { step, hex: rgbToHex(base), base: true };
    const c = oklchToRgb({ L: SCALE_L[i], C: peakC * SCALE_C[i], h: o.h });
    return { step, hex: rgbToHex(c), base: false };
  });
}

/** 2 色の間を OKLab（見た目に自然）または sRGB で n 段階に補間 */
export function gradientSteps(a: Rgb, b: Rgb, n: number, space: 'oklab' | 'srgb' = 'oklab'): string[] {
  const out: string[] = [];
  const A = rgbToOklch(a), B = rgbToOklch(b);
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0 : i / (n - 1);
    if (space === 'srgb') out.push(rgbToHex({ r: a.r + (b.r - a.r) * t, g: a.g + (b.g - a.g) * t, b: a.b + (b.b - a.b) * t }));
    else {
      // OKLab で直線補間（色相を回さないので、補色どうしでも濁りにくい中間色になる）
      const la = { L: A.L, a: A.C * Math.cos((A.h * Math.PI) / 180), b: A.C * Math.sin((A.h * Math.PI) / 180) };
      const lb = { L: B.L, a: B.C * Math.cos((B.h * Math.PI) / 180), b: B.C * Math.sin((B.h * Math.PI) / 180) };
      const L = la.L + (lb.L - la.L) * t, x = la.a + (lb.a - la.a) * t, y = la.b + (lb.b - la.b) * t;
      out.push(rgbToHex(oklchToRgb({ L, C: Math.hypot(x, y), h: (Math.atan2(y, x) * 180) / Math.PI })));
    }
  }
  return out;
}

/** 明るさ違い（tint/shade）: 白と黒に向かって混ぜる */
export function tintsShades(base: Rgb, n = 5): { tints: string[]; shades: string[] } {
  const tints: string[] = [], shades: string[] = [];
  for (let i = 1; i <= n; i++) {
    const t = i / (n + 1);
    tints.push(rgbToHex({ r: base.r + (255 - base.r) * t, g: base.g + (255 - base.g) * t, b: base.b + (255 - base.b) * t }));
    shades.push(rgbToHex({ r: base.r * (1 - t), g: base.g * (1 - t), b: base.b * (1 - t) }));
  }
  return { tints, shades };
}
