import { beforeEach, describe, expect, it } from 'vitest';
import { KEYS, MAX_FAVS, loadDrafts, loadFavs, loadSettings, toggleFav, upsertDraft } from '../src/lib/storage.ts';

const mem = new Map<string, string>();
beforeEach(() => {
  mem.clear();
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, v),
    removeItem: (k: string) => void mem.delete(k),
  } as Storage;
});

describe('保存', () => {
  it('お気に入りは同じ文で切り替わり、上限で切れる', () => {
    let l = toggleFav([], 'a', 'x', 1);
    l = toggleFav(l, 'b', 'x', 2);
    expect(l.map((f) => f.text)).toEqual(['b', 'a']);
    expect(toggleFav(l, 'a', 'x').map((f) => f.text)).toEqual(['b']);
    let many: ReturnType<typeof toggleFav> = [];
    for (let i = 0; i < MAX_FAVS + 5; i++) many = toggleFav(many, String(i), 'x', i);
    expect(many.length).toBe(MAX_FAVS);
  });
  it('壊れた値は読み飛ばす', () => {
    mem.set(KEYS.favs, '{broken');
    expect(loadFavs()).toEqual([]);
    mem.set(KEYS.drafts, JSON.stringify([{ id: '1', title: 't', text: 'x', at: 1 }, { id: 2 }]));
    expect(loadDrafts().length).toBe(1);
    mem.set(KEYS.settings, JSON.stringify({ theme: 'neon', perLine: 999 }));
    expect(loadSettings()).toEqual({ theme: 'auto', perLine: 15 });
  });
  it('保存した文面は同じ id で上書きされ先頭に来る', () => {
    const a = upsertDraft([], { id: '1', title: 'a', text: 'x', at: 1 });
    const b = upsertDraft(a, { id: '2', title: 'b', text: 'y', at: 2 });
    const c = upsertDraft(b, { id: '1', title: 'a2', text: 'z', at: 3 });
    expect(c.map((d) => d.title)).toEqual(['a2', 'b']);
  });
});
