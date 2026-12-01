import { describe, expect, it } from 'vitest';
import { IDENTITY, apply, clampTransform, coverScale, coversFrame, effectiveDpi, initialTransform, invert, matrix, moveBy, zoomAt } from '../src/lib/transform.ts';

const close = (a: [number, number], b: [number, number]) => {
  expect(a[0]).toBeCloseTo(b[0], 6);
  expect(a[1]).toBeCloseTo(b[1], 6);
};

describe('切り抜きの計算', () => {
  it('同じ大きさなら恒等変換', () => {
    const m = matrix(100, 100, 100, 100, IDENTITY);
    close(apply(m, 0, 0), [0, 0]);
    close(apply(m, 100, 100), [100, 100]);
  });

  it('枠を覆う倍率で、画像の中心が枠の中心に来る', () => {
    expect(coverScale(200, 100, 100, 100)).toBe(1);
    expect(coverScale(1000, 2000, 300, 400)).toBeCloseTo(0.3);
    const m = matrix(200, 100, 100, 100, IDENTITY);
    close(apply(m, 100, 50), [50, 50]);
    // 縦長の写真を 30×40 の枠（354×472 px）に: 横幅がぴったり
    const m2 = matrix(1200, 1600, 354, 472, IDENTITY);
    close(apply(m2, 0, 800), [0, 236]);
    close(apply(m2, 1200, 800), [354, 236]);
  });

  it('拡大とずれ', () => {
    const m = matrix(100, 100, 100, 100, { zoom: 2, ox: 0.1, oy: -0.2, rot: 0 });
    close(apply(m, 50, 50), [60, 30]);
    close(apply(m, 60, 50), [80, 30]);
  });

  it('回転（時計回り 90 度・傾き補正 5 度）と逆変換', () => {
    const m = matrix(100, 100, 100, 100, { zoom: 1, ox: 0, oy: 0, rot: 90 });
    close(apply(m, 60, 50), [50, 60]);
    const t = { zoom: 1.3, ox: 0.05, oy: 0.1, rot: -5 };
    const m2 = matrix(1200, 1600, 354, 472, t);
    const inv = invert(m2);
    for (const p of [[0, 0], [300, 400], [1200, 1600]] as Array<[number, number]>) {
      const q = apply(m2, ...p);
      close(apply(inv, ...q), p);
    }
    // 回転しても中心は動かない
    const c = apply(matrix(100, 100, 100, 100, { zoom: 1, ox: 0, oy: 0, rot: 7 }), 50, 50);
    close(c, [50, 50]);
  });

  it('実効解像度（dpi）', () => {
    // 1000 px の正方形を 1 インチ角に → 1000 dpi
    expect(effectiveDpi(1000, 1000, 25.4, 25.4, IDENTITY)).toBeCloseTo(1000);
    expect(effectiveDpi(1000, 1000, 25.4, 25.4, { ...IDENTITY, zoom: 2 })).toBeCloseTo(500);
    // 1200×1600 の写真を履歴書（30×40）いっぱいに → 横 1200 px が 30 mm → 約 1016 dpi
    expect(effectiveDpi(1200, 1600, 30, 40, IDENTITY)).toBeCloseTo(1016, 0);
  });

  it('枠に余白が出るか', () => {
    expect(coversFrame(1200, 1600, 30, 40, IDENTITY)).toBe(true);
    expect(coversFrame(1200, 1600, 30, 40, { ...IDENTITY, zoom: 0.8 })).toBe(false);
    expect(coversFrame(1200, 1600, 30, 40, { ...IDENTITY, rot: 10 })).toBe(false);
    expect(coversFrame(1200, 1600, 30, 40, { ...IDENTITY, rot: 10, zoom: 1.5 })).toBe(true);
    expect(coversFrame(1200, 1600, 30, 40, { ...IDENTITY, ox: 0.3 })).toBe(false);
  });

  it('指の位置を中心に拡大（その点の画像は動かない）', () => {
    const t0 = { zoom: 1.2, ox: 0.1, oy: 0, rot: 3 };
    const fx = 80;
    const fy = 40;
    const before = apply(invert(matrix(400, 500, 300, 400, t0)), fx, fy);
    const t1 = zoomAt(t0, 1.5, fx, fy, 300, 400);
    expect(t1.zoom).toBeCloseTo(1.8);
    close(apply(matrix(400, 500, 300, 400, t1), ...before), [fx, fy]);
    expect(zoomAt(t0, 100, 0, 0, 300, 400).zoom).toBe(8);
  });

  it('ドラッグ・値の範囲・初期位置', () => {
    expect(moveBy(IDENTITY, 30, -40, 300, 400)).toEqual({ zoom: 1, ox: 0.1, oy: -0.1, rot: 0 });
    expect(clampTransform({ zoom: 99, ox: 9, oy: Number.NaN, rot: -90 })).toEqual({ zoom: 8, ox: 2, oy: 0, rot: -45 });
    const t = initialTransform(1200, 2000, 300, 400);
    expect(t.oy).toBeGreaterThan(0);
    expect(coversFrame(1200, 2000, 300, 400, t)).toBe(true);
    expect(initialTransform(1200, 1600, 300, 400).oy).toBe(0);
  });
});
