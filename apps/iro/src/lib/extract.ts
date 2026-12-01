/**
 * 画像の主要色の抽出（メディアンカット → OKLab での k-means で仕上げ）。
 * 入力は canvas の getImageData の並び（RGBA）。ブラウザの中だけで計算し、画像はどこにも送らない。
 */
import { rgbToHex, rgbToOklab, type Rgb } from './color.ts';

export type Swatch = { hex: string; rgb: Rgb; share: number };

type Px = [number, number, number];

/** 透明に近い画素を除き、最大 maxSamples 個に間引いた画素 */
export function samplePixels(data: Uint8ClampedArray, maxSamples = 40000): Px[] {
  const total = data.length / 4;
  const step = Math.max(1, Math.floor(total / maxSamples));
  const out: Px[] = [];
  for (let i = 0; i < total; i += step) {
    const o = i * 4;
    if (data[o + 3] < 128) continue;
    out.push([data[o], data[o + 1], data[o + 2]]);
  }
  return out;
}

function medianCut(px: Px[], k: number): Px[][] {
  const boxes: Px[][] = [px];
  while (boxes.length < k) {
    // いちばん幅の広い箱を、幅の広い軸の中央値で分ける
    let bi = -1, bestRange = -1, bestAxis = 0;
    boxes.forEach((b, i) => {
      if (b.length < 2) return;
      for (let a = 0; a < 3; a++) {
        let lo = 255, hi = 0;
        for (const p of b) {
          if (p[a] < lo) lo = p[a];
          if (p[a] > hi) hi = p[a];
        }
        // 画素数の多い箱を優先（主要色を細かく分ける）
        const score = (hi - lo) * Math.sqrt(b.length);
        if (score > bestRange) {
          bestRange = score;
          bi = i;
          bestAxis = a;
        }
      }
    });
    if (bi < 0 || bestRange <= 0) break;
    const b = boxes[bi].slice().sort((x, y) => x[bestAxis] - y[bestAxis]);
    const mid = Math.floor(b.length / 2);
    boxes.splice(bi, 1, b.slice(0, mid), b.slice(mid));
  }
  return boxes.filter((b) => b.length > 0);
}

const mean = (b: Px[]): Px => {
  const s: Px = [0, 0, 0];
  for (const p of b) {
    s[0] += p[0];
    s[1] += p[1];
    s[2] += p[2];
  }
  return [s[0] / b.length, s[1] / b.length, s[2] / b.length];
};

/**
 * 主要色を k 色まで。似すぎた色（ΔE OK < 0.04）はまとめる。割合の大きい順。
 */
export function extractPalette(data: Uint8ClampedArray, k = 6): Swatch[] {
  const px = samplePixels(data);
  if (!px.length) return [];
  const boxes = medianCut(px, Math.max(1, k * 2));
  // OKLab での k-means（中心はメディアンカットの平均から。決定的）
  const lab = px.map((p) => {
    const o = rgbToOklab({ r: p[0], g: p[1], b: p[2] });
    return [o.L, o.a, o.b] as Px;
  });
  let centers = boxes.map((b) => {
    const m = mean(b);
    const o = rgbToOklab({ r: m[0], g: m[1], b: m[2] });
    return [o.L, o.a, o.b] as Px;
  });
  const assign = new Int32Array(px.length);
  for (let iter = 0; iter < 8; iter++) {
    for (let i = 0; i < lab.length; i++) {
      let best = 0, bd = Infinity;
      for (let c = 0; c < centers.length; c++) {
        const d = (lab[i][0] - centers[c][0]) ** 2 + (lab[i][1] - centers[c][1]) ** 2 + (lab[i][2] - centers[c][2]) ** 2;
        if (d < bd) {
          bd = d;
          best = c;
        }
      }
      assign[i] = best;
    }
    const sums = centers.map(() => [0, 0, 0, 0]);
    for (let i = 0; i < lab.length; i++) {
      const s = sums[assign[i]];
      s[0] += lab[i][0];
      s[1] += lab[i][1];
      s[2] += lab[i][2];
      s[3]++;
    }
    centers = centers.map((c, i) => (sums[i][3] ? ([sums[i][0] / sums[i][3], sums[i][1] / sums[i][3], sums[i][2] / sums[i][3]] as Px) : c));
  }
  // 各クラスタの代表色は、元の画素の平均（sRGB）
  const groups: { rgb: Px; n: number; lab: Px }[] = centers.map((c) => ({ rgb: [0, 0, 0], n: 0, lab: c }));
  for (let i = 0; i < px.length; i++) {
    const g = groups[assign[i]];
    g.rgb[0] += px[i][0];
    g.rgb[1] += px[i][1];
    g.rgb[2] += px[i][2];
    g.n++;
  }
  let list = groups.filter((g) => g.n > 0).map((g) => ({ rgb: [g.rgb[0] / g.n, g.rgb[1] / g.n, g.rgb[2] / g.n] as Px, n: g.n, lab: g.lab }));
  list.sort((a, b) => b.n - a.n);
  // 似た色をまとめる
  const merged: typeof list = [];
  for (const g of list) {
    const near = merged.find((m) => Math.hypot(m.lab[0] - g.lab[0], m.lab[1] - g.lab[1], m.lab[2] - g.lab[2]) < 0.04);
    if (near) near.n += g.n;
    else merged.push({ ...g });
  }
  list = merged.slice(0, k);
  const total = px.length;
  return list.map((g) => {
    const rgb = { r: Math.round(g.rgb[0]), g: Math.round(g.rgb[1]), b: Math.round(g.rgb[2]) };
    return { hex: rgbToHex(rgb), rgb, share: g.n / total };
  });
}
