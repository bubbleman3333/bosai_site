import { describe, expect, it } from 'vitest';
import { A4, CARD_SHEET, LABEL_PRESETS, backOrder, cellRects, centered, layoutProblems, paginate, presetById, startToColRow, zipBoxes } from '../src/lib/layout.ts';

describe('ラベルの面の座標（mm）', () => {
  it('12 面: 2 列×6 段、86.4×42.3mm を用紙の中央に', () => {
    const l = presetById('12')!.layout;
    const r = cellRects(l);
    expect(r).toHaveLength(12);
    expect(l.left).toBeCloseTo(17.35, 2);
    expect(l.top).toBeCloseTo(21.6, 2);
    expect(r[0]).toEqual({ x: 17.35, y: 21.6, w: 86.4, h: 42.3 });
    expect(r[1]).toEqual({ x: 17.35 + 86.4 + 2.5, y: 21.6, w: 86.4, h: 42.3 });
    expect(r[2].y).toBeCloseTo(21.6 + 42.3, 2);
    // 右下の面の右端・下端は中央に置いたぶん左右・上下の余白と同じ
    const last = r[11];
    expect(A4.w - (last.x + last.w)).toBeCloseTo(l.left, 2);
    expect(A4.h - (last.y + last.h)).toBeCloseTo(l.top, 2);
  });
  it('すべてのプリセットが A4 に収まる', () => {
    for (const p of LABEL_PRESETS) {
      expect(layoutProblems(p.layout), p.id).toEqual([]);
      expect(cellRects(p.layout)).toHaveLength(p.layout.cols * p.layout.rows);
    }
    expect(LABEL_PRESETS.map((p) => p.layout.cols * p.layout.rows)).toEqual(expect.arrayContaining([10, 12, 18, 21, 24, 44]));
  });
  it('はみ出しを知らせる', () => {
    expect(layoutProblems({ ...centered(2, 6, 86.4, 42.3), left: 40 })[0]).toMatch(/右端/);
    expect(layoutProblems({ ...centered(2, 6, 86.4, 42.3), top: -1 })[0]).toMatch(/マイナス/);
  });
  it('名刺 10 面: 91×55mm、左 14mm・上 11mm', () => {
    const r = cellRects(CARD_SHEET);
    expect(r).toHaveLength(10);
    expect(r[0]).toEqual({ x: 14, y: 11, w: 91, h: 55 });
    expect(r[9]).toEqual({ x: 105, y: 231, w: 91, h: 55 });
  });
});

describe('開始位置とページ分け', () => {
  it('使いかけのシート: 5 面目から', () => {
    const pages = paginate(['a', 'b', 'c'], 12, 5);
    expect(pages).toHaveLength(1);
    expect(pages[0].slice(0, 7)).toEqual([null, null, null, null, 'a', 'b', 'c']);
  });
  it('2 枚目は 1 面目から', () => {
    const items = Array.from({ length: 10 }, (_, i) => i);
    const pages = paginate(items, 12, 11);
    expect(pages).toHaveLength(2);
    expect(pages[0].slice(10)).toEqual([0, 1]);
    expect(pages[1].slice(0, 8)).toEqual([2, 3, 4, 5, 6, 7, 8, 9]);
    expect(pages[1][8]).toBeNull();
  });
  it('1 人あたりの枚数・範囲外の開始位置', () => {
    expect(paginate(['a', 'b'], 4, 1, 2)[0]).toEqual(['a', 'a', 'b', 'b']);
    expect(paginate(['a'], 4, 99)[0]).toEqual([null, null, null, 'a']);
    expect(paginate([], 4)).toEqual([[null, null, null, null]]);
  });
  it('開始位置の列・段', () => {
    expect(startToColRow(5, 2)).toEqual({ col: 1, row: 3 });
    expect(startToColRow(6, 3)).toEqual({ col: 3, row: 2 });
  });
});

describe('封筒・名刺の両面', () => {
  it('郵便番号枠: はがき（幅 100mm）の 1 つ目は左から 44mm、7 つ目の右端は右から約 8mm', () => {
    const b = zipBoxes(100);
    expect(b).toHaveLength(7);
    expect(b[0].x).toBeCloseTo(44, 1);
    expect(100 - (b[6].x + b[6].w)).toBeCloseTo(8.2, 1);
    expect(b[0].y).toBe(12);
    // 長形 3 号（幅 120mm）は右端からの距離が同じ
    expect(zipBoxes(120)[0].x).toBeCloseTo(64, 1);
    // 補正
    expect(zipBoxes(100, 1, -2)[0]).toMatchObject({ x: 45, y: 10 });
  });
  it('裏面は長辺とじなら列を左右逆に', () => {
    expect(backOrder(2, 5)).toEqual([1, 0, 3, 2, 5, 4, 7, 6, 9, 8]);
    expect(backOrder(2, 2, 'short')).toEqual([2, 3, 0, 1]);
  });
});
