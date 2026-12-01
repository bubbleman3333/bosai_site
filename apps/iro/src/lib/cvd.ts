/**
 * 色覚多様性のシミュレーション。
 * Machado, Oliveira & Fernandes (2009) "A Physiologically-based Model for Simulation of Color Vision Deficiency" の
 * 重さ 1.0（2 色覚）の行列を、線形 sRGB に掛ける。あくまで見え方の目安で、感じ方には個人差がある。
 */
import { fromLinear, toLinear, type Rgb } from './color.ts';

export type CvdType = 'protan' | 'deutan' | 'tritan' | 'achroma';
export const CVD_TYPES: CvdType[] = ['protan', 'deutan', 'tritan', 'achroma'];
export const CVD_LABEL: Record<CvdType, string> = {
  protan: 'P 型（1 型）',
  deutan: 'D 型（2 型）',
  tritan: 'T 型（3 型）',
  achroma: '全色盲（明暗のみ）',
};
export const CVD_NOTE: Record<CvdType, string> = {
  protan: '赤の感度が弱い・ない見え方。赤と緑、赤と黒が近く見えやすい',
  deutan: '緑の感度が弱い・ない見え方。日本人男性の約 5% といわれる色覚のうち最も多い型',
  tritan: '青の感度が弱い・ない見え方。青と緑、黄と白が近く見えやすい（まれ）',
  achroma: '色を明るさだけで見たときの目安（グレースケール）',
};

type M3 = readonly [readonly [number, number, number], readonly [number, number, number], readonly [number, number, number]];

export const MACHADO: Record<Exclude<CvdType, 'achroma'>, M3> = {
  protan: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deutan: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  tritan: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039],
  ],
};

const c255 = (x: number) => Math.min(255, Math.max(0, x));

/** 1 色の見え方 */
export function simulate(c: Rgb, type: CvdType): Rgb {
  const r = toLinear(c.r), g = toLinear(c.g), b = toLinear(c.b);
  if (type === 'achroma') {
    const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const v = c255(fromLinear(y));
    return { r: v, g: v, b: v };
  }
  const m = MACHADO[type];
  const lin = m.map((row) => row[0] * r + row[1] * g + row[2] * b);
  return { r: c255(fromLinear(Math.min(1, Math.max(0, lin[0])))), g: c255(fromLinear(Math.min(1, Math.max(0, lin[1])))), b: c255(fromLinear(Math.min(1, Math.max(0, lin[2])))) };
}

/** 画像（RGBA の並び）をまとめて変換する。速さのため 256 段階の表を使う */
export function simulatePixels(src: Uint8ClampedArray, type: CvdType): Uint8ClampedArray {
  const out = new Uint8ClampedArray(src.length);
  const lin = new Float64Array(256);
  for (let i = 0; i < 256; i++) lin[i] = toLinear(i);
  for (let i = 0; i < src.length; i += 4) {
    const c = simulateLinear(lin[src[i]], lin[src[i + 1]], lin[src[i + 2]], type);
    out[i] = c[0];
    out[i + 1] = c[1];
    out[i + 2] = c[2];
    out[i + 3] = src[i + 3];
  }
  return out;
}

function simulateLinear(r: number, g: number, b: number, type: CvdType): [number, number, number] {
  if (type === 'achroma') {
    const v = fromLinear(0.2126 * r + 0.7152 * g + 0.0722 * b);
    return [v, v, v];
  }
  const m = MACHADO[type];
  const f = (row: readonly [number, number, number]) => fromLinear(Math.min(1, Math.max(0, row[0] * r + row[1] * g + row[2] * b)));
  return [f(m[0]), f(m[1]), f(m[2])];
}
