import { describe, expect, it } from 'vitest';
import { createStore, defaultSettings, mergeSettings, type StorageAreaLike } from '../../src/storage/store';
import { handleSelection } from '../../src/core/contextMenu';

function memoryArea(initial: Record<string, unknown> = {}): StorageAreaLike & { data: Record<string, unknown> } {
  const data: Record<string, unknown> = structuredClone(initial);
  return {
    data,
    async get(keys) {
      const list = Array.isArray(keys) ? keys : [keys];
      return Object.fromEntries(list.filter((k) => k in data).map((k) => [k, structuredClone(data[k])]));
    },
    async set(items) {
      Object.assign(data, structuredClone(items));
    },
    async remove(keys) {
      for (const k of Array.isArray(keys) ? keys : [keys]) delete data[k];
    },
  };
}

describe('store', () => {
  it('returns defaults on first run', async () => {
    const s = createStore(memoryArea());
    expect(await s.loadSettings()).toEqual(defaultSettings());
    expect(await s.loadHistory()).toEqual([]);
    expect(await s.loadWaitlist()).toBeNull();
  });
  it('merges partial settings with defaults', async () => {
    const s = createStore(memoryArea({ settings: { plan: 'pro', platforms: [{ id: 'mercari', feePermille: 80 }] } }));
    const settings = await s.loadSettings();
    expect(settings.plan).toBe('pro');
    expect(settings.platforms[0]).toMatchObject({ id: 'mercari', feePermille: 80, rounding: 'floor', name: 'メルカリ' });
    expect(settings.platforms).toHaveLength(3);
    expect(settings.shippingPresets.length).toBeGreaterThan(0);
  });
  it('ignores broken values', () => {
    const s = mergeSettings({
      plan: 'gold',
      platforms: 'x',
      shippingPresets: [{ id: 'a', name: '', amount: 1 }, { id: 'b', name: 'B', amount: -1 }, { id: 'c', name: 'C', amount: 100, platform: 'zzz' }],
      defaultPlatform: 'ebay',
      sellerPaysShipping: 'yes',
    });
    expect(s.plan).toBe('free');
    expect(s.platforms).toEqual(defaultSettings().platforms);
    expect(s.shippingPresets).toEqual([{ id: 'c', name: 'C', amount: 100, platform: 'all', builtin: false }]);
    expect(s.defaultPlatform).toBe('mercari');
    expect(s.sellerPaysShipping).toBe(true);
    expect(mergeSettings(null)).toEqual(defaultSettings());
    expect(mergeSettings([1, 2])).toEqual(defaultSettings());
  });
  it('persists rate changes and resets without losing history/waitlist', async () => {
    const area = memoryArea();
    const s = createStore(area);
    await s.updateSettings((st) => ({
      ...st,
      plan: 'pro',
      platforms: st.platforms.map((p) => (p.id === 'mercari' ? { ...p, feePermille: 80 } : p)),
    }));
    expect((await s.loadSettings()).platforms[0].feePermille).toBe(80);
    await s.saveHistory([]);
    await s.saveWaitlist({ email: 'a@example.com', registeredAt: 'now', source: 'csv' });
    const reset = await s.resetSettings();
    expect(reset.platforms[0].feePermille).toBe(100);
    expect(reset.plan).toBe('pro');
    expect(area.data.history).toEqual([]);
    expect(await s.loadWaitlist()).toEqual({ email: 'a@example.com', registeredAt: 'now', source: 'csv' });
  });
  it('takes pending price once', async () => {
    const session = memoryArea({ pendingPrice: 12800 });
    const s = createStore(memoryArea(), session);
    expect(await s.takePendingPrice()).toBe(12800);
    expect(await s.takePendingPrice()).toBeNull();
  });
  it('survives a throwing storage', async () => {
    const bad: StorageAreaLike = {
      get: () => Promise.reject(new Error('boom')),
      set: () => Promise.reject(new Error('boom')),
      remove: () => Promise.reject(new Error('boom')),
    };
    const s = createStore(bad, bad);
    expect(await s.loadSettings()).toEqual(defaultSettings());
    expect(await s.loadHistory()).toEqual([]);
    expect(await s.takePendingPrice()).toBeNull();
  });
});

describe('handleSelection (background context menu)', () => {
  const deps = (openOk: boolean) => {
    const calls: string[] = [];
    return {
      calls,
      d: {
        setPendingPrice: async (p: number) => void calls.push(`pending:${p}`),
        openPopup: async () => {
          calls.push('open');
          if (!openOk) throw new Error('no');
        },
        setBadge: async (t: string) => void calls.push(`badge:${t}`),
      },
    };
  };
  it('stores price and opens popup', async () => {
    const { calls, d } = deps(true);
    expect(await handleSelection('¥12,800', d)).toBe('popup');
    expect(calls).toEqual(['pending:12800', 'open']);
  });
  it('falls back to badge', async () => {
    const { calls, d } = deps(false);
    expect(await handleSelection('¥12,800', d)).toBe('badge');
    expect(calls).toEqual(['pending:12800', 'open', 'badge:¥']);
  });
  it('ignores text without a price', async () => {
    const { calls, d } = deps(true);
    expect(await handleSelection('hello', d)).toBe('ignored');
    expect(calls).toEqual([]);
  });
});
