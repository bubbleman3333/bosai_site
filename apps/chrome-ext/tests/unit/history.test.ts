import { describe, expect, it } from 'vitest';
import { addHistory, normalizeHistory, removeHistory } from '../../src/core/history';
import type { HistoryEntry } from '../../src/core/types';

const entry = (id: string): HistoryEntry => ({
  id,
  savedAt: '2026-11-30T00:00:00.000Z',
  platform: 'mercari',
  memo: `item ${id}`,
  price: 3000,
  cost: 1000,
  shipping: 210,
  otherCost: 0,
  fee: 300,
  payout: 2490,
  profit: 1490,
  marginPermille: 497,
});

describe('history', () => {
  it('adds new entries to the front', () => {
    const { history } = addHistory([entry('a')], entry('b'), 'free');
    expect(history.map((e) => e.id)).toEqual(['b', 'a']);
  });
  it('caps free history at 10 and reports eviction', () => {
    let list: HistoryEntry[] = [];
    for (let i = 0; i < 10; i++) {
      const r = addHistory(list, entry(String(i)), 'free');
      expect(r.evicted).toBe(false);
      list = r.history;
    }
    const r = addHistory(list, entry('10'), 'free');
    expect(r.evicted).toBe(true);
    expect(r.history).toHaveLength(10);
    expect(r.history[0].id).toBe('10');
    expect(r.history.some((e) => e.id === '0')).toBe(false);
  });
  it('keeps more than 10 for pro', () => {
    let list: HistoryEntry[] = [];
    for (let i = 0; i < 15; i++) list = addHistory(list, entry(String(i)), 'pro').history;
    expect(list).toHaveLength(15);
  });
  it('removes by id', () => {
    expect(removeHistory([entry('a'), entry('b')], 'a').map((e) => e.id)).toEqual(['b']);
  });
  it('treats broken data as empty / drops broken rows', () => {
    expect(normalizeHistory('oops')).toEqual([]);
    expect(normalizeHistory({ a: 1 })).toEqual([]);
    expect(normalizeHistory([entry('a'), { id: 'x' }, null, 3])).toHaveLength(1);
    expect(addHistory(null, entry('a'), 'free').history).toHaveLength(1);
  });
});
