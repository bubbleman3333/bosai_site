import { describe, expect, it } from 'vitest';
import { adjustColor, adjustPixels, autoBackgroundMask, brush, brushLine, colorDistance, compositeBackground, edgeSeeds, featherMask, floodFill, hexToRgb, medianColor, NO_ADJUST, toleranceToDistance, type Rgb } from '../src/lib/imageops.ts';

function img(w: number, h: number, f: (x: number, y: number) => Rgb) {
  const d = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const c = f(x, y);
      d.set([...c, 255], (y * w + x) * 4);
    }
  return d;
}

describe('色の距離と塗りつぶし', () => {
  it('色の距離', () => {
    expect(colorDistance([0, 0, 0], [0, 0, 0])).toBe(0);
    expect(colorDistance([0, 0, 0], [255, 255, 255])).toBeCloseTo(441.67, 1);
    expect(colorDistance([10, 20, 30], [13, 24, 30])).toBe(5);
    expect(toleranceToDistance(50)).toBe(100);
    expect(toleranceToDistance(500)).toBe(200);
  });

  it('近い色だけを、つながっている範囲で塗る（線の向こうへは漏れない）', () => {
    const w = 10;
    const h = 10;
    // 左 4 列が青、5 列目が黒い線、右も青
    const d = img(w, h, (x) => (x === 4 ? [0, 0, 0] : [170, 200, 230]));
    const mask = new Uint8Array(w * h);
    const n = floodFill(d, w, h, [[0, 0]], [170, 200, 230], 20, mask);
    expect(n).toBe(40);
    expect(mask[0]).toBe(255);
    expect(mask[5]).toBe(0);
  });

  it('少しの色むらは許容度で含められる', () => {
    const d = img(6, 1, (x) => [200 + x * 6, 200, 200]);
    const narrow = new Uint8Array(6);
    floodFill(d, 6, 1, [[0, 0]], [200, 200, 200], 10, narrow);
    expect(Array.from(narrow)).toEqual([255, 255, 0, 0, 0, 0]);
    const wide = new Uint8Array(6);
    floodFill(d, 6, 1, [[0, 0]], [200, 200, 200], 40, wide);
    expect(Array.from(wide).every((v) => v === 255)).toBe(true);
  });

  it('自動の背景検出: 端の色を基準に、人型の部分は残す', () => {
    const w = 40;
    const h = 50;
    const d = img(w, h, (x, y) => (Math.hypot(x - 20, y - 22) < 9 || (y > 34 && Math.abs(x - 20) < 14) ? [230, 185, 155] : [190, 210, 235]));
    const { mask, ref, count } = autoBackgroundMask(d, w, h, 20);
    expect(ref).toEqual([190, 210, 235]);
    expect(mask[0]).toBe(255);
    expect(mask[22 * w + 20]).toBe(0); // 顔
    expect(mask[45 * w + 20]).toBe(0); // 体
    expect(count).toBeGreaterThan(w * h * 0.4);
    expect(edgeSeeds(10, 10).length).toBe(10 + 5 * 2);
    expect(medianColor([[1, 2, 3], [9, 9, 9], [5, 5, 5]])).toEqual([5, 5, 5]);
  });

  it('ブラシで塗る・戻す、縁をぼかす', () => {
    const w = 20;
    const mask = new Uint8Array(w * w);
    brush(mask, w, w, 10, 10, 4, 255);
    expect(mask[10 * w + 10]).toBe(255);
    expect(mask[0]).toBe(0);
    brush(mask, w, w, 10, 10, 2, 0);
    expect(mask[10 * w + 10]).toBe(0);
    const line = new Uint8Array(w * w);
    brushLine(line, w, w, 2, 2, 17, 2, 1.5, 255);
    for (let x = 3; x <= 16; x++) expect(line[2 * w + x]).toBeGreaterThan(200);
    const hard = new Uint8Array(w * w);
    for (let i = 0; i < w * w; i++) hard[i] = i % w < 10 ? 255 : 0;
    const soft = featherMask(hard, w, w, 2);
    expect(soft[5 * w + 2]).toBe(255);
    expect(soft[5 * w + 17]).toBe(0);
    expect(soft[5 * w + 10]).toBeGreaterThan(0);
    expect(soft[5 * w + 10]).toBeLessThan(255);
  });

  it('背景を単色にする（mask の濃さで混ぜる）', () => {
    const d = img(3, 1, () => [100, 100, 100]);
    compositeBackground(d, Uint8Array.from([255, 0, 128]), [255, 255, 255]);
    expect(Array.from(d.slice(0, 3))).toEqual([255, 255, 255]);
    expect(Array.from(d.slice(4, 7))).toEqual([100, 100, 100]);
    expect(d[8]).toBe(178);
    expect(hexToRgb('#a9c8e8')).toEqual([169, 200, 232]);
    expect(hexToRgb('bad')).toEqual([255, 255, 255]);
  });
});

describe('明るさ・コントラスト・色味・モノクロ', () => {
  it('1 色の調整', () => {
    expect(adjustColor([100, 100, 100], NO_ADJUST)).toEqual([100, 100, 100]);
    expect(adjustColor([100, 100, 100], { ...NO_ADJUST, brightness: 50 })).toEqual([164, 164, 164]);
    const c = adjustColor([200, 60, 60], { ...NO_ADJUST, contrast: 50 });
    expect(c[0]).toBeGreaterThan(200);
    expect(c[1]).toBeLessThan(60);
    const warm = adjustColor([128, 128, 128], { ...NO_ADJUST, warmth: 30 });
    expect(warm[0]).toBeGreaterThan(warm[2]);
    const mono = adjustColor([200, 60, 20], { ...NO_ADJUST, mono: true });
    expect(mono[0]).toBe(mono[1]);
    expect(mono[1]).toBe(mono[2]);
    const gray = adjustColor([200, 60, 20], { ...NO_ADJUST, saturation: -100 });
    expect(gray[0]).toBe(gray[2]);
  });

  it('画像全体の調整は 1 色の調整と同じ結果', () => {
    const a = { brightness: 12, contrast: 20, saturation: 30, warmth: -15, mono: false };
    const d = img(3, 1, (x) => [[200, 60, 20], [30, 140, 220], [128, 128, 128]][x] as Rgb);
    const expected = [[200, 60, 20], [30, 140, 220], [128, 128, 128]].map((c) => adjustColor(c as Rgb, a));
    adjustPixels(d, a);
    for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) expect(Math.abs(d[i * 4 + k] - expected[i][k])).toBeLessThanOrEqual(1);
    const m = img(1, 1, () => [200, 60, 20]);
    adjustPixels(m, { ...NO_ADJUST, mono: true });
    expect(m[0]).toBe(m[1]);
  });
});
