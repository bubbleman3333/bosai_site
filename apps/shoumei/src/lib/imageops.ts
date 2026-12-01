/**
 * 画素の処理（明るさ・コントラスト・色味・モノクロ・背景の塗りつぶし）。
 * ImageData と同じ並び（RGBA の Uint8ClampedArray）を受け取る純粋な関数。機械学習のモデルは使わない。
 */

export type Rgb = [number, number, number];

export type Adjust = {
  /** -100〜100 */
  brightness: number;
  contrast: number;
  saturation: number;
  /** 色味（マイナスで青み、プラスで赤み） */
  warmth: number;
  mono: boolean;
};

export const NO_ADJUST: Adjust = { brightness: 0, contrast: 0, saturation: 0, warmth: 0, mono: false };

export const isNoAdjust = (a: Adjust) => !a.brightness && !a.contrast && !a.saturation && !a.warmth && !a.mono;

const clamp = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : v);

/** 色の距離（RGB のユークリッド距離。0〜441） */
export function colorDistance(a: Rgb, b: Rgb): number {
  const dr = a[0] - b[0];
  const dg = a[1] - b[1];
  const db = a[2] - b[2];
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/** 許容度（0〜100）→ 色の距離 */
export const toleranceToDistance = (tol: number) => (Math.max(0, Math.min(100, tol)) / 100) * 200;

/** 1 画素の調整（テストしやすいように 1 色単位でも使える） */
export function adjustColor(c: Rgb, a: Adjust): Rgb {
  let [r, g, b] = c;
  if (a.brightness) {
    const k = a.brightness * 1.28;
    r += k;
    g += k;
    b += k;
  }
  if (a.contrast) {
    const f = (259 * (a.contrast * 1.28 + 255)) / (255 * (259 - a.contrast * 1.28));
    r = f * (r - 128) + 128;
    g = f * (g - 128) + 128;
    b = f * (b - 128) + 128;
  }
  if (a.warmth) {
    const k = a.warmth * 0.3;
    r += k;
    b -= k;
  }
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  if (a.saturation) {
    const s = 1 + a.saturation / 100;
    r = lum + (r - lum) * s;
    g = lum + (g - lum) * s;
    b = lum + (b - lum) * s;
  }
  if (a.mono) {
    const l = 0.299 * r + 0.587 * g + 0.114 * b;
    r = g = b = l;
  }
  return [Math.round(clamp(r)), Math.round(clamp(g)), Math.round(clamp(b))];
}

/** 画像全体の調整（その場で書き換える） */
export function adjustPixels(data: Uint8ClampedArray, a: Adjust): void {
  if (isNoAdjust(a)) return;
  // 256 階調の表にできる部分（明るさ・コントラスト・色味）は先に表にして速くする
  const lutR = new Uint8ClampedArray(256);
  const lutG = new Uint8ClampedArray(256);
  const lutB = new Uint8ClampedArray(256);
  const base: Adjust = { ...a, saturation: 0, mono: false };
  for (let v = 0; v < 256; v++) {
    lutR[v] = adjustColor([v, 0, 0], base)[0];
    lutG[v] = adjustColor([0, v, 0], { ...base, warmth: 0 })[1];
    lutB[v] = adjustColor([0, 0, v], base)[2];
  }
  const s = 1 + a.saturation / 100;
  for (let i = 0; i < data.length; i += 4) {
    let r = lutR[data[i]];
    let g = lutG[data[i + 1]];
    let b = lutB[data[i + 2]];
    if (a.saturation || a.mono) {
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      if (a.saturation) {
        r = clamp(lum + (r - lum) * s);
        g = clamp(lum + (g - lum) * s);
        b = clamp(lum + (b - lum) * s);
      }
      if (a.mono) r = g = b = 0.299 * r + 0.587 * g + 0.114 * b;
    }
    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
  }
}

/** 指定した位置の色 */
export const pixelAt = (data: Uint8ClampedArray, w: number, x: number, y: number): Rgb => {
  const i = (y * w + x) * 4;
  return [data[i], data[i + 1], data[i + 2]];
};

/** 色の中央値（背景の基準色を、髪や肩が少し入っても崩れないように取る） */
export function medianColor(colors: Rgb[]): Rgb {
  if (!colors.length) return [255, 255, 255];
  const med = (k: 0 | 1 | 2) => {
    const v = colors.map((c) => c[k]).sort((x, y) => x - y);
    return v[Math.floor(v.length / 2)];
  };
  return [med(0), med(1), med(2)];
}

/** 背景の自動検出に使う種（上端の全体と、左右の端の上 55%） */
export function edgeSeeds(w: number, h: number, step = 1): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let x = 0; x < w; x += step) out.push([x, 0]);
  const yMax = Math.floor(h * 0.55);
  for (let y = 0; y < yMax; y += step) {
    out.push([0, y]);
    out.push([w - 1, y]);
  }
  return out;
}

/**
 * 色の近さによる塗りつぶし（4 近傍）。基準色との距離が maxDist 以下の画素をつないで mask に value を書く。
 * 返り値は塗った画素数。
 */
export function floodFill(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  seeds: Array<[number, number]>,
  ref: Rgb,
  maxDist: number,
  mask: Uint8Array,
  value = 255,
): number {
  const seen = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;
  const d2 = maxDist * maxDist;
  const ok = (p: number) => {
    const i = p * 4;
    const dr = data[i] - ref[0];
    const dg = data[i + 1] - ref[1];
    const db = data[i + 2] - ref[2];
    return dr * dr + dg * dg + db * db <= d2;
  };
  for (const [x, y] of seeds) {
    if (x < 0 || y < 0 || x >= w || y >= h) continue;
    const p = y * w + x;
    if (seen[p]) continue;
    seen[p] = 1;
    if (ok(p)) queue[tail++] = p;
  }
  let n = 0;
  while (head < tail) {
    const p = queue[head++];
    mask[p] = value;
    n++;
    const x = p % w;
    const nb = [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p >= w ? p - w : -1, p < w * (h - 1) ? p + w : -1];
    for (const q of nb) {
      if (q < 0 || seen[q]) continue;
      seen[q] = 1;
      if (ok(q)) queue[tail++] = q;
    }
  }
  return n;
}

/** 背景を自動で選ぶ（上と左右の端から、端の色に近い部分をつなげる） */
export function autoBackgroundMask(data: Uint8ClampedArray, w: number, h: number, tol: number): { mask: Uint8Array; ref: Rgb; count: number } {
  const seeds = edgeSeeds(w, h, Math.max(1, Math.floor(w / 200)));
  const ref = medianColor(seeds.filter((_, i) => i % 3 === 0).map(([x, y]) => pixelAt(data, w, x, y)));
  const mask = new Uint8Array(w * h);
  const count = floodFill(data, w, h, seeds, ref, toleranceToDistance(tol), mask);
  return { mask, ref, count };
}

/** 円いブラシで mask を塗る（value 255 = 背景にする、0 = 元に戻す）。縁は少しぼかす */
export function brush(mask: Uint8Array, w: number, h: number, cx: number, cy: number, r: number, value: number): void {
  const x0 = Math.max(0, Math.floor(cx - r));
  const x1 = Math.min(w - 1, Math.ceil(cx + r));
  const y0 = Math.max(0, Math.floor(cy - r));
  const y1 = Math.min(h - 1, Math.ceil(cy + r));
  const soft = Math.max(1, r * 0.25);
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      if (d > r) continue;
      const k = d < r - soft ? 1 : (r - d) / soft;
      const p = y * w + x;
      const cur = mask[p];
      mask[p] = Math.round(cur + (value - cur) * k);
    }
}

/** 2 点のあいだをブラシでなぞる（速く動かしても途切れないように） */
export function brushLine(mask: Uint8Array, w: number, h: number, ax: number, ay: number, bx: number, by: number, r: number, value: number): void {
  const len = Math.hypot(bx - ax, by - ay);
  const steps = Math.max(1, Math.ceil(len / Math.max(1, r / 3)));
  for (let i = 1; i <= steps; i++) brush(mask, w, h, ax + ((bx - ax) * i) / steps, ay + ((by - ay) * i) / steps, r, value);
}

/** mask の縁をぼかす（箱型フィルター、横→縦）。髪の境目が不自然に切れないように */
export function featherMask(mask: Uint8Array, w: number, h: number, r: number): Uint8Array {
  if (r < 1) return mask.slice();
  const tmp = new Float32Array(w * h);
  const out = new Uint8Array(w * h);
  const win = r * 2 + 1;
  for (let y = 0; y < h; y++) {
    let sum = 0;
    for (let x = -r; x <= r; x++) sum += mask[y * w + Math.min(w - 1, Math.max(0, x))];
    for (let x = 0; x < w; x++) {
      tmp[y * w + x] = sum / win;
      sum += mask[y * w + Math.min(w - 1, x + r + 1)] - mask[y * w + Math.max(0, x - r)];
    }
  }
  for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let y = -r; y <= r; y++) sum += tmp[Math.min(h - 1, Math.max(0, y)) * w + x];
    for (let y = 0; y < h; y++) {
      out[y * w + x] = Math.round(sum / win);
      sum += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x];
    }
  }
  return out;
}

/** mask の部分を単色にする（mask の値で混ぜる） */
export function compositeBackground(data: Uint8ClampedArray, mask: Uint8Array, color: Rgb): void {
  for (let p = 0, i = 0; p < mask.length; p++, i += 4) {
    const k = mask[p];
    if (!k) continue;
    const a = k / 255;
    data[i] = Math.round(data[i] + (color[0] - data[i]) * a);
    data[i + 1] = Math.round(data[i + 1] + (color[1] - data[i + 1]) * a);
    data[i + 2] = Math.round(data[i + 2] + (color[2] - data[i + 2]) * a);
  }
}

export function hexToRgb(hex: string): Rgb {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return [255, 255, 255];
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** 背景の色の候補 */
export const BG_COLORS: Array<{ id: string; name: string; hex: string }> = [
  { id: 'white', name: '白', hex: '#ffffff' },
  { id: 'offwhite', name: 'オフホワイト', hex: '#f4f4f0' },
  { id: 'blue', name: '青', hex: '#a9c8e8' },
  { id: 'gray', name: 'グレー', hex: '#c8cacc' },
];
