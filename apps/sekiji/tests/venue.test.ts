import { describe, expect, it } from 'vitest';
import { buildLayout, FLOWER_NAMES, tableName } from '../src/lib/venue.ts';
import type { Shape, Venue } from '../src/lib/types.ts';

const venue = (p: Partial<Venue> = {}): Venue => ({ shape: 'round', tables: 8, perTable: 8, cols: 0, takasago: true, naming: 'alpha', customNames: [], ...p });

describe('会場の配置', () => {
  for (const shape of ['round', 'long', 'kushi', 'ko', 'classroom', 'meeting'] as Shape[]) {
    it(`${shape}: 席の数・上座の順番が 0 から重複なし・会場の中に収まる`, () => {
      const v = venue({ shape, tables: 7, perTable: 8 });
      const l = buildLayout(v);
      const single = shape === 'ko' || shape === 'meeting';
      expect(l.tables.length).toBe(single ? 1 : 7);
      expect(l.tables.map((t) => t.rank).sort((a, b) => a - b)).toEqual(l.tables.map((_, i) => i));
      for (const t of l.tables) {
        expect(t.seats.length).toBe(8);
        expect(t.seats.map((s) => s.rank).sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
        for (const s of t.seats) {
          expect(s.x).toBeGreaterThan(-0.01);
          expect(s.x).toBeLessThan(l.width + 0.01);
          expect(s.y).toBeGreaterThan(-0.01);
          expect(s.y).toBeLessThan(l.height + 0.01);
        }
      }
    });
  }

  it('円卓: 高砂に近い（上の）卓ほど上座。最前列の真ん中が 1 番', () => {
    const l = buildLayout(venue({ tables: 9, perTable: 6 }));
    const top = l.tables.find((t) => t.rank === 0)!;
    expect(top.cy).toBe(Math.min(...l.tables.map((t) => t.cy)));
    expect(Math.abs(top.cx - l.centerX)).toBeLessThan(0.01);
    expect(top.side).toBe('none');
    // 左右で新郎側・新婦側
    expect(l.tables.filter((t) => t.side === 'groom').every((t) => t.cx < l.centerX)).toBe(true);
    expect(l.tables.filter((t) => t.side === 'bride').every((t) => t.cx > l.centerX)).toBe(true);
    // 卓の中: いちばん上（高砂側）の席が上座
    for (const t of l.tables) {
      const s0 = t.seats.find((s) => s.rank === 0)!;
      expect(s0.y).toBeCloseTo(Math.min(...t.seats.map((s) => s.y)), 5);
    }
  });

  it('会議室: 奥の短い辺（議長席）が上座', () => {
    const l = buildLayout(venue({ shape: 'meeting', perTable: 9 }));
    const t = l.tables[0];
    expect(t.seats[0].rank).toBe(0);
    expect(t.seats[0].y).toBeLessThan(Math.min(...t.seats.slice(1).map((s) => s.y)));
  });

  it('卓名: A〜Z・AA、番号、花の名前、自由', () => {
    const v = venue();
    expect(tableName(v, 0)).toBe('A');
    expect(tableName(v, 25)).toBe('Z');
    expect(tableName(v, 26)).toBe('AA');
    expect(tableName({ ...v, naming: 'number' }, 4)).toBe('5');
    expect(tableName({ ...v, naming: 'flower' }, 0)).toBe(FLOWER_NAMES[0]);
    expect(tableName({ ...v, naming: 'custom', customNames: ['ひまわり', ''] }, 0)).toBe('ひまわり');
    expect(tableName({ ...v, naming: 'custom', customNames: ['ひまわり', ''] }, 1)).toBe('2');
  });
});
