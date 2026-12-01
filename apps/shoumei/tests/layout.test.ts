import { describe, expect, it } from 'vitest';
import { DEFAULT_LAYOUT, cropMarks, fitCount, gridLayout, mixedLayout, overlaps, type Sheet } from '../src/lib/layout.ts';
import { findPaper } from '../src/lib/specs.ts';

const L = findPaper('l');
const L2 = findPaper('2l');
const A4 = findPaper('a4');

function inside(s: Sheet, margin: number) {
  for (const c of s.cells) {
    expect(c.x).toBeGreaterThanOrEqual(margin - 1e-6);
    expect(c.y).toBeGreaterThanOrEqual(margin - 1e-6);
    expect(c.x + c.w).toBeLessThanOrEqual(s.w - margin + 1e-6);
    expect(c.y + c.h).toBeLessThanOrEqual(s.h - margin + 1e-6);
  }
  for (let i = 0; i < s.cells.length; i++) for (let j = i + 1; j < s.cells.length; j++) expect(overlaps(s.cells[i], s.cells[j])).toBe(false);
}

describe('面付け', () => {
  it('1 方向に並ぶ数', () => {
    expect(fitCount(83, 30, 2)).toBe(2);
    expect(fitCount(121, 30, 2)).toBe(3);
    expect(fitCount(94, 30, 2)).toBe(3); // ちょうど
    expect(fitCount(10, 30, 2)).toBe(0);
  });

  it('L 判に履歴書（30×40）: 横向きで 6 枚、中央にそろう座標', () => {
    const s = gridLayout(L, 30, 40);
    expect(s.landscape).toBe(true);
    expect([s.w, s.h]).toEqual([127, 89]);
    expect(s.cells).toHaveLength(6);
    expect(s.cells.map((c) => [c.x, c.y])).toEqual([
      [16.5, 3.5],
      [48.5, 3.5],
      [80.5, 3.5],
      [16.5, 45.5],
      [48.5, 45.5],
      [80.5, 45.5],
    ]);
    inside(s, 3);
  });

  it('L 判にパスポート（35×45）は 4 枚、運転免許（24×30）は 9 枚', () => {
    const p = gridLayout(L, 35, 45);
    expect(p.cells).toHaveLength(4);
    expect(p.landscape).toBe(false);
    inside(p, 3);
    const m = gridLayout(L, 24, 30);
    expect(m.cells).toHaveLength(9);
    inside(m, 3);
  });

  it('2L 判・A4 の枚数', () => {
    expect(gridLayout(L2, 30, 40).cells).toHaveLength(12);
    expect(gridLayout(L2, 35, 45).cells).toHaveLength(9);
    const a4 = gridLayout(A4, 30, 40);
    expect(a4.cells).toHaveLength(36);
    expect(a4.landscape).toBe(false);
    inside(a4, 3);
  });

  it('向きの指定と、枚数の上限', () => {
    expect(gridLayout(L, 30, 40, { ...DEFAULT_LAYOUT, orientation: 'portrait' }).cells).toHaveLength(4);
    const two = gridLayout(L, 30, 40, DEFAULT_LAYOUT, 'main', 2);
    expect(two.cells).toHaveLength(2);
    expect(two.overflow).toBe(0);
    // 2 枚だけでも用紙の中央に置く
    const cx = (two.cells[0].x + two.cells[1].x + 30) / 2;
    expect(cx).toBeCloseTo(two.w / 2);
    const many = gridLayout(L, 30, 40, DEFAULT_LAYOUT, 'main', 10);
    expect(many.cells).toHaveLength(6);
    expect(many.overflow).toBe(4);
  });

  it('余白と間隔を広げると枚数が減る', () => {
    expect(gridLayout(L, 30, 40, { ...DEFAULT_LAYOUT, margin: 8, gap: 4 }).cells.length).toBeLessThan(6);
  });

  it('異なるサイズの混在（履歴書 2 枚 + パスポート 2 枚）: 重ならず全部入る', () => {
    const s = mixedLayout(L, [
      { key: 'rirekisho', w: 30, h: 40, count: 2 },
      { key: 'passport', w: 35, h: 45, count: 2 },
    ]);
    expect(s.overflow).toBe(0);
    expect(s.cells).toHaveLength(4);
    expect(s.cells.filter((c) => c.key === 'passport')).toHaveLength(2);
    expect(s.cells.filter((c) => c.key === 'rirekisho').every((c) => c.w === 30 && c.h === 40)).toBe(true);
    inside(s, 3);
  });

  it('混在で入りきらない分は overflow に数える', () => {
    const s = mixedLayout(L, [
      { key: 'a', w: 35, h: 45, count: 6 },
      { key: 'b', w: 24, h: 30, count: 6 },
    ]);
    expect(s.cells.length + s.overflow).toBe(12);
    expect(s.overflow).toBeGreaterThan(0);
    inside(s, 3);
    // 用紙より大きい写真は置かない
    expect(mixedLayout(L, [{ key: 'x', w: 100, h: 140, count: 1 }]).overflow).toBe(1);
  });

  it('切り取り線（トンボ）は写真ごとに 8 本、写真の内側に入らない', () => {
    const s = gridLayout(L, 30, 40);
    const marks = cropMarks(s.cells, 1.5, 0.4);
    expect(marks).toHaveLength(48);
    for (const [x1, y1, x2, y2] of marks)
      for (const c of s.cells) {
        const mx = (x1 + x2) / 2;
        const my = (y1 + y2) / 2;
        expect(mx > c.x + 1e-6 && mx < c.x + c.w - 1e-6 && my > c.y + 1e-6 && my < c.y + c.h - 1e-6).toBe(false);
      }
  });
});
