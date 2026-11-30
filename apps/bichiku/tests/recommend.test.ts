import { describe, expect, it } from 'vitest';
import { recommend, stockStatus, itemAmount } from '../src/lib/recommend';
import type { Item } from '../src/lib/types';

const byCat = (rs: { category: string; required: number }[]) => Object.fromEntries(rs.map((r) => [r.category, r.required]));

const item = (p: Partial<Item>): Item => ({
  id: p.id ?? 'x',
  name: p.name ?? '品目',
  category: p.category ?? 'water',
  count: p.count ?? 1,
  perUnit: p.perUnit ?? 1,
  expiry: p.expiry ?? null,
  note: '',
  updatedAt: '2026-11-30T00:00:00Z',
});

describe('recommend', () => {
  it('大人2人・7日分', () => {
    const r = byCat(recommend({ adults: 2, days: 7 }));
    expect(r).toEqual({ water: 42, staple: 42, toilet: 70, gas: 12 });
  });

  it('大人1人・3日分ではボンベを切り上げる', () => {
    const r = byCat(recommend({ adults: 1, days: 3 }));
    expect(r.water).toBe(9);
    expect(r.staple).toBe(9);
    expect(r.toilet).toBe(15);
    expect(r.gas).toBe(3); // 6 × 3 / 7 = 2.57 → 3
  });

  it('乳幼児は水に含め、食事・トイレからは除き、ミルクとおむつを加える', () => {
    const r = byCat(recommend({ adults: 2, infants: 1, days: 7 }));
    expect(r.water).toBe(63);
    expect(r.staple).toBe(42);
    expect(r.toilet).toBe(70);
    expect(r.milk).toBe(42);
    expect(r.diaper).toBe(56);
  });

  it('高齢者がいると常備薬を最低7日分', () => {
    const r = byCat(recommend({ elderly: 2, days: 3 }));
    expect(r.medicine).toBe(14);
    expect(r.water).toBe(18);
  });

  it('ペットは最低5日分、7日指定なら7日分', () => {
    expect(byCat(recommend({ adults: 1, pets: 2, days: 3 })).petFood).toBe(10);
    expect(byCat(recommend({ adults: 1, pets: 2, days: 7 })).petWater).toBe(14);
  });

  it('不正値は0人・7日として扱う', () => {
    expect(recommend({ adults: -3, children: Number.NaN })).toEqual([]);
    expect(byCat(recommend({ adults: 1.9, days: 0 })).water).toBe(21);
  });

  it('すべての推奨に出典が付いている', () => {
    for (const r of recommend({ adults: 1, children: 1, infants: 1, elderly: 1, pets: 1, days: 7 })) {
      expect(r.sources.length).toBeGreaterThan(0);
    }
  });
});

describe('stockStatus', () => {
  const today = '2026-11-30';
  it('期限切れは在庫に数えず、不足量を出す', () => {
    const items = [
      item({ id: 'a', category: 'water', count: 6, perUnit: 2, expiry: '2030-01-01' }),
      item({ id: 'b', category: 'water', count: 6, perUnit: 2, expiry: '2026-11-29' }),
      item({ id: 'c', category: 'water', count: 2, perUnit: 0.5, expiry: null }),
    ];
    const water = stockStatus({ adults: 1, days: 7 }, items, today).find((s) => s.category === 'water')!;
    expect(water.required).toBe(21);
    expect(water.have).toBe(13);
    expect(water.shortage).toBe(8);
    expect(water.ratio).toBeCloseTo(13 / 21);
  });

  it('期限当日はまだ在庫に数える・足りていれば不足0', () => {
    const items = [item({ category: 'gas', count: 10, perUnit: 1, expiry: today })];
    const gas = stockStatus({ adults: 1, days: 7 }, items, today).find((s) => s.category === 'gas')!;
    expect(gas.shortage).toBe(0);
    expect(gas.ratio).toBe(1);
  });

  it('itemAmount は負の値を0に丸める', () => {
    expect(itemAmount({ count: -1, perUnit: 2 })).toBe(0);
    expect(itemAmount({ count: 3, perUnit: 0.5 })).toBe(1.5);
  });
});
