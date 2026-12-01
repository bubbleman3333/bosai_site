import { describe, expect, it } from 'vitest';
import { cellLayout, layoutPages } from '../lib/imposition';

describe('layoutPages', () => {
  it('5 枚を 2 面 → 3 ページ、最後のページは 1 枚', () => {
    expect(layoutPages(['a', 'b', 'c', 'd', 'e'], 2)).toEqual([['a', 'b'], ['c', 'd'], ['e']]);
  });
  it('0 枚 → 0 ページ', () => {
    expect(layoutPages([], 4)).toEqual([]);
    expect(layoutPages([], 2, 'repeat')).toEqual([]);
  });
  it('4 面で同じ掲示物を並べる', () => {
    expect(layoutPages(['a'], 4, 'repeat')).toEqual([['a', 'a', 'a', 'a']]);
    expect(layoutPages(['a', 'b'], 2, 'repeat')).toEqual([['a', 'a'], ['b', 'b']]);
  });
  it('1 面は 1 掲示物 1 ページ', () => {
    expect(layoutPages(['a', 'b', 'c'], 1)).toEqual([['a'], ['b'], ['c']]);
  });
});

describe('cellLayout', () => {
  it('2 面は A4 横に 2 列、4 面は A4 縦に 2×2。面は印字領域に収まる', () => {
    const two = cellLayout(2);
    expect(two).toMatchObject({ pageOrientation: 'landscape', cols: 2, rows: 1 });
    expect(two.cellW * 2).toBeLessThan(297 - 24);
    const four = cellLayout(4);
    expect(four).toMatchObject({ pageOrientation: 'portrait', cols: 2, rows: 2 });
    expect(four.cellH * 2).toBeLessThan(297 - 24);
    expect(four.cellW).toBeGreaterThan(80);
  });
});
