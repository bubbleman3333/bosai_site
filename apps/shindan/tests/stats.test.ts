import { describe, expect, it } from 'vitest';
import { parseStats, statsView } from '../src/lib/stats';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const ids = ['a-b', 'a-c', 'b-a', 'b-c'];

describe('stats', () => {
  it('初期値の stats.json は非表示', () => {
    const s = parseStats(JSON.parse(readFileSync(resolve(__dirname, '../public/stats.json'), 'utf8')));
    expect(s).not.toBeNull();
    expect(statsView(s, ids)).toBeNull();
  });

  it('total < 100 や updatedAt なしは非表示', () => {
    expect(statsView({ updatedAt: '2026-11-30', total: 99, counts: { 'a-b': 99 } }, ids)).toBeNull();
    expect(statsView({ updatedAt: null, total: 500, counts: { 'a-b': 500 } }, ids)).toBeNull();
    expect(statsView({ updatedAt: 'not-a-date', total: 500, counts: {} }, ids)).toBeNull();
    expect(parseStats({ total: 'x' })).toBeNull();
    expect(parseStats(null)).toBeNull();
  });

  it('割合と順位。同数は並び順', () => {
    const v = statsView({ updatedAt: '2026-11-30T00:00:00Z', total: 1000, counts: { 'a-b': 62, 'a-c': 500, 'b-a': 62, 'b-c': 376 } }, ids)!;
    expect(v.rows.map((r) => [r.id, r.pct, r.rank])).toEqual([
      ['a-c', 50, 1],
      ['b-c', 37.6, 2],
      ['a-b', 6.2, 3],
      ['b-a', 6.2, 4],
    ]);
    expect(v.total).toBe(1000);
  });
});
