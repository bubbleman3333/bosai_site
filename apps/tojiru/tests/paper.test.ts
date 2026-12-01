import { describe, expect, it } from 'vitest';
import { describeSize, fitInto, gridFor, layoutImages, mm2pt, paperSize, PX_TO_PT } from '../src/lib/paper.ts';

const near = (a: number, b: number, d = 0.01) => expect(Math.abs(a - b)).toBeLessThan(d);

describe('用紙サイズ', () => {
  it('A4 縦・横（pt）', () => {
    const [w, h] = paperSize('A4', 'portrait');
    near(w, 595.28);
    near(h, 841.89);
    expect(paperSize('A4', 'landscape')).toEqual([h, w]);
  });
  it('B5 は JIS B5、はがき', () => {
    near(paperSize('B5', 'portrait')[0], mm2pt(182));
    near(paperSize('postcard', 'portrait')[1], mm2pt(148));
  });
  it('サイズの表示', () => {
    expect(describeSize(595.28, 841.89)).toBe('A4');
    expect(describeSize(841.89, 595.28)).toBe('A4 横');
    expect(describeSize(612, 792)).toBe('レター');
    expect(describeSize(100, 100)).toBe('35×35mm');
  });
});

describe('配置', () => {
  it('fitInto は縦横比を保って中央に', () => {
    expect(fitInto(200, 100, { x: 0, y: 0, w: 100, h: 100 })).toEqual({ x: 0, y: 25, w: 100, h: 50 });
    expect(fitInto(10, 10, { x: 0, y: 0, w: 100, h: 50 }, false)).toEqual({ x: 45, y: 20, w: 10, h: 10 });
  });
  it('gridFor', () => {
    expect(gridFor(4, false)).toEqual([2, 2]);
    expect(gridFor(6, false)).toEqual([2, 3]);
    expect(gridFor(6, true)).toEqual([3, 2]);
    expect(gridFor(2, false)).toEqual([1, 2]);
  });
  it('1 枚に 1 つ・自動の向き（横長の写真は横向きの用紙）', () => {
    const s = layoutImages([{ w: 1200, h: 800 }, { w: 600, h: 900 }], { paper: 'A4', orientation: 'auto', margin: 10, perPage: 1, gap: 5 });
    expect(s).toHaveLength(2);
    expect(s[0].size[0]).toBeGreaterThan(s[0].size[1]);
    expect(s[1].size[0]).toBeLessThan(s[1].size[1]);
    const r = s[0].items[0].rect;
    // 余白 10mm の内側に収まり、縦横比 3:2 を保つ
    near(r.w / r.h, 1.5);
    expect(r.x).toBeGreaterThanOrEqual(mm2pt(10) - 0.01);
    expect(r.y).toBeGreaterThanOrEqual(mm2pt(10) - 0.01);
    expect(r.x + r.w).toBeLessThanOrEqual(s[0].size[0] - mm2pt(10) + 0.01);
  });
  it('1 枚に 4 つ（2×2・左上から）、端数の用紙', () => {
    const imgs = Array.from({ length: 5 }, () => ({ w: 100, h: 100 }));
    const s = layoutImages(imgs, { paper: 'A4', orientation: 'portrait', margin: 0, perPage: 4, gap: 0 });
    expect(s.map((x) => x.items.length)).toEqual([4, 1]);
    const [a, b, c] = s[0].items.map((i) => i.rect);
    expect(a.y).toBeGreaterThan(c.y); // 1 つ目が上の段
    expect(b.x).toBeGreaterThan(a.x); // 2 つ目が右
    expect(s[1].items[0].index).toBe(4);
  });
  it('用紙を画像と同じ大きさに（96dpi 相当）', () => {
    const s = layoutImages([{ w: 960, h: 480 }], { paper: 'image', orientation: 'auto', margin: 0, perPage: 4, gap: 5 });
    expect(s[0].size).toEqual([960 * PX_TO_PT, 480 * PX_TO_PT]);
  });
});
