import { describe, expect, it } from 'vitest';
import {
  cmToPx,
  cropRect,
  forcedRatio,
  formatBytes,
  makePlan,
  mapPoint,
  MAX_SIDE,
  normRotation,
  orientedSize,
  outputSize,
  parseRatio,
  pxToCm,
  reduction,
  toSourceRect,
  type Orient,
  type Resize,
  type Rotation,
} from '../src/lib/size.ts';
import { DEFAULT_RESIZE } from '../src/lib/settings.ts';

const R = (p: Partial<Resize>): Resize => ({ ...DEFAULT_RESIZE, noEnlarge: false, ...p });

describe('outputSize（リサイズの計算）', () => {
  it('変えない', () => expect(outputSize(4032, 3024, R({ mode: 'none' }))).toEqual({ w: 4032, h: 3024 }));
  it('％', () => expect(outputSize(4032, 3024, R({ mode: 'percent', percent: 25 }))).toEqual({ w: 1008, h: 756 }));
  it('幅だけ指定（縦横比を保つ・四捨五入）', () => expect(outputSize(1000, 667, R({ mode: 'width', width: 300 }))).toEqual({ w: 300, h: 200 }));
  it('高さだけ指定', () => expect(outputSize(1600, 900, R({ mode: 'height', height: 450 }))).toEqual({ w: 800, h: 450 }));
  it('長辺: 横長と縦長で同じ長辺', () => {
    expect(outputSize(4000, 3000, R({ mode: 'long', long: 1920 }))).toEqual({ w: 1920, h: 1440 });
    expect(outputSize(3000, 4000, R({ mode: 'long', long: 1920 }))).toEqual({ w: 1440, h: 1920 });
  });
  it('短辺', () => expect(outputSize(4000, 3000, R({ mode: 'short', long: 1080 }))).toEqual({ w: 1440, h: 1080 }));
  it('幅と高さ: 枠に収める（縦横比を固定）', () => {
    expect(outputSize(4000, 3000, R({ mode: 'box', width: 1000, height: 1000, fit: 'contain' }))).toEqual({ w: 1000, h: 750 });
    expect(outputSize(3000, 4000, R({ mode: 'box', width: 1000, height: 1000, fit: 'contain' }))).toEqual({ w: 750, h: 1000 });
  });
  it('幅と高さ: 引き伸ばす・切り抜いてぴったり', () => {
    expect(outputSize(4000, 3000, R({ mode: 'box', width: 500, height: 500, fit: 'stretch' }))).toEqual({ w: 500, h: 500 });
    expect(outputSize(3000, 3000, R({ mode: 'box', width: 1080, height: 1080, fit: 'cover' }))).toEqual({ w: 1080, h: 1080 });
  });
  it('印刷: 3×4cm・350dpi → 413×551', () => expect(outputSize(1000, 1333, R({ mode: 'print', printW: 3, printH: 4, dpi: 350 }))).toEqual({ w: 413, h: 551 }));
  it('元より大きくしない', () => {
    expect(outputSize(800, 600, R({ mode: 'long', long: 1920, noEnlarge: true }))).toEqual({ w: 800, h: 600 });
    expect(outputSize(800, 600, R({ mode: 'percent', percent: 200, noEnlarge: true }))).toEqual({ w: 800, h: 600 });
    expect(outputSize(800, 600, R({ mode: 'percent', percent: 200, noEnlarge: false }))).toEqual({ w: 1600, h: 1200 });
  });
  it('不正な値は元のまま・0 にはしない', () => {
    expect(outputSize(800, 600, R({ mode: 'width', width: 0 }))).toEqual({ w: 800, h: 600 });
    expect(outputSize(800, 600, R({ mode: 'percent', percent: NaN }))).toEqual({ w: 800, h: 600 });
    expect(outputSize(5000, 10, R({ mode: 'width', width: 100 }))).toEqual({ w: 100, h: 1 });
  });
  it('ブラウザの上限を超えない', () => {
    const s = outputSize(1000, 1000, R({ mode: 'percent', percent: 1000 }));
    expect(s.w).toBeLessThanOrEqual(MAX_SIDE);
    expect(s.w * s.h).toBeLessThanOrEqual(100_000_000);
  });
});

describe('印刷サイズ（cm・dpi）', () => {
  it('cm → px', () => {
    expect(cmToPx(3, 350)).toBe(413);
    expect(cmToPx(4, 350)).toBe(551);
    expect(cmToPx(3.5, 350)).toBe(482);
    expect(cmToPx(4.5, 350)).toBe(620);
    expect(cmToPx(21, 300)).toBe(2480);
    expect(cmToPx(29.7, 300)).toBe(3508);
    expect(cmToPx(2.54, 72)).toBe(72);
  });
  it('px → cm', () => expect(pxToCm(300, 300)).toBeCloseTo(2.54));
});

describe('向き', () => {
  it('回転の正規化', () => {
    expect(normRotation(-90)).toBe(270);
    expect(normRotation(450)).toBe(90);
    expect(normRotation(360)).toBe(0);
  });
  it('90・270 度で幅と高さが入れ替わる', () => {
    expect(orientedSize(400, 300, 90)).toEqual({ w: 300, h: 400 });
    expect(orientedSize(400, 300, 180)).toEqual({ w: 400, h: 300 });
  });
  it('mapPoint: 右に 90 度回すと左上の点は右上へ', () => {
    expect(mapPoint(0, 0, 400, 300, { rotate: 90, flipH: false, flipV: false })).toEqual({ x: 300, y: 0 });
    expect(mapPoint(0, 0, 400, 300, { rotate: 0, flipH: true, flipV: false })).toEqual({ x: 400, y: 0 });
  });
  it('toSourceRect: すべての回転・反転で、元の長方形の角が切り抜き枠の角に移る', () => {
    const sw = 400;
    const sh = 300;
    for (const rotate of [0, 90, 180, 270] as Rotation[]) {
      for (const flipH of [false, true]) {
        for (const flipV of [false, true]) {
          const o: Orient = { rotate, flipH, flipV };
          const os = orientedSize(sw, sh, rotate);
          const r = { x: 30, y: 20, w: Math.min(100, os.w - 30), h: Math.min(120, os.h - 20) };
          const src = toSourceRect(r, sw, sh, o);
          const corners = [
            mapPoint(src.x, src.y, sw, sh, o),
            mapPoint(src.x + src.w, src.y, sw, sh, o),
            mapPoint(src.x, src.y + src.h, sw, sh, o),
            mapPoint(src.x + src.w, src.y + src.h, sw, sh, o),
          ];
          const xs = corners.map((c) => c.x).sort((a, b) => a - b);
          const ys = corners.map((c) => c.y).sort((a, b) => a - b);
          expect([xs[0], ys[0], xs[3] - xs[0], ys[3] - ys[0]], JSON.stringify(o)).toEqual([r.x, r.y, r.w, r.h]);
          expect(src.x).toBeGreaterThanOrEqual(0);
          expect(src.y).toBeGreaterThanOrEqual(0);
          expect(src.x + src.w).toBeLessThanOrEqual(sw);
          expect(src.y + src.h).toBeLessThanOrEqual(sh);
        }
      }
    }
  });
});

describe('切り抜き', () => {
  it('比率の解釈', () => {
    expect(parseRatio('4:3')).toBeCloseTo(4 / 3);
    expect(parseRatio('16×9')).toBeCloseTo(16 / 9);
    expect(parseRatio('1.91:1')).toBeCloseTo(1.91);
    expect(parseRatio('none')).toBeNull();
    expect(parseRatio('0:3')).toBeNull();
  });
  it('入る最大の枠を中央に', () => {
    expect(cropRect(4000, 3000, { ratio: 1, cx: 0.5, cy: 0.5, zoom: 1 })).toEqual({ x: 500, y: 0, w: 3000, h: 3000 });
    expect(cropRect(3000, 4000, { ratio: 1, cx: 0.5, cy: 0.5, zoom: 1 })).toEqual({ x: 0, y: 500, w: 3000, h: 3000 });
    expect(cropRect(4000, 3000, { ratio: 3 / 4, cx: 0.5, cy: 0.5, zoom: 1 })).toEqual({ x: 875, y: 0, w: 2250, h: 3000 });
  });
  it('位置は画像の中に収める・大きさの変更', () => {
    expect(cropRect(4000, 3000, { ratio: 1, cx: 0, cy: 0.5, zoom: 1 })).toEqual({ x: 0, y: 0, w: 3000, h: 3000 });
    expect(cropRect(4000, 3000, { ratio: 1, cx: 1, cy: 0.5, zoom: 1 })).toEqual({ x: 1000, y: 0, w: 3000, h: 3000 });
    expect(cropRect(4000, 3000, { ratio: 1, cx: 0.5, cy: 0.5, zoom: 0.5 })).toEqual({ x: 1250, y: 750, w: 1500, h: 1500 });
  });
  it('比率なしは全体', () => expect(cropRect(10, 20, { ratio: null, cx: 0.1, cy: 0.1, zoom: 0.3 })).toEqual({ x: 0, y: 0, w: 10, h: 20 }));
  it('ぴったりのサイズ・印刷は、その比率で切り抜く', () => {
    expect(forcedRatio(R({ mode: 'box', width: 1080, height: 1350, fit: 'cover' }))).toBeCloseTo(0.8);
    expect(forcedRatio(R({ mode: 'box', width: 1080, height: 1350, fit: 'contain' }))).toBeNull();
    expect(forcedRatio(R({ mode: 'print', printW: 3, printH: 4 }))).toBeCloseTo(0.75);
  });
});

describe('makePlan', () => {
  it('縦長の写真をメルカリの正方形に（回転なし）', () => {
    const p = makePlan(3024, 4032, { rotate: 0, flipH: false, flipV: false }, { ratio: null, cx: 0.5, cy: 0.5, zoom: 1 }, R({ mode: 'box', width: 1080, height: 1080, fit: 'cover' }));
    expect(p.crop).toEqual({ x: 0, y: 504, w: 3024, h: 3024 });
    expect(p.out).toEqual({ w: 1080, h: 1080 });
  });
  it('右に回転して 3:4 で切り抜き、長辺 800', () => {
    const p = makePlan(4000, 3000, { rotate: 90, flipH: false, flipV: false }, { ratio: 3 / 4, cx: 0.5, cy: 0.5, zoom: 1 }, R({ mode: 'long', long: 800 }));
    expect(p.oriented).toEqual({ w: 3000, h: 4000 });
    expect(p.crop).toEqual({ x: 0, y: 0, w: 3000, h: 4000 });
    expect(p.source).toEqual({ x: 0, y: 0, w: 4000, h: 3000 });
    expect(p.out).toEqual({ w: 600, h: 800 });
  });
  it('縮小率（目標サイズで縮めるとき）', () => {
    const p = makePlan(2000, 1000, { rotate: 0, flipH: false, flipV: false }, { ratio: null, cx: 0.5, cy: 0.5, zoom: 1 }, R({ mode: 'none' }), 0.5);
    expect(p.out).toEqual({ w: 1000, h: 500 });
  });
});

describe('表示', () => {
  it('バイト数', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(2048)).toBe('2.0 KB');
    expect(formatBytes(204800)).toBe('200 KB');
    expect(formatBytes(3 * 1024 * 1024)).toBe('3.00 MB');
  });
  it('削減率', () => {
    expect(reduction(1000, 250)).toBe(75);
    expect(reduction(1000, 1200)).toBe(-20);
    expect(reduction(0, 10)).toBe(0);
  });
});
