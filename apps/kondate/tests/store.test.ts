import { describe, expect, it } from 'vitest';
import { backupJson, daysLeft, emptyStore, restoreJson, sanitize, sortStock } from '../src/core/store.ts';
import { generateWeek } from '../src/core/menu.ts';
import { BUILTIN_RECIPES } from '../src/data/recipes.ts';

describe('保存とバックアップ', () => {
  it('壊れたデータは読める分だけ', () => {
    expect(sanitize(null)).toEqual(emptyStore());
    const s = sanitize({ servings: 99, myRecipes: [{ id: 'a', title: 'x', ings: [['玉ねぎ', '1個'], [1, 2]], steps: ['a', 3] }, { id: 'b' }], stock: [{ id: 's', name: '牛乳', date: '2026-13' }], settings: { theme: 'dark' } });
    expect(s.servings).toBe(12);
    expect(s.myRecipes.length).toBe(1);
    expect(s.myRecipes[0].ings).toEqual([['玉ねぎ', '1個']]);
    expect(s.myRecipes[0].steps).toEqual(['a']);
    expect(s.stock[0].date).toBe('');
    expect(s.settings.theme).toBe('dark');
  });
  it('バックアップ → 復元で同じ内容', () => {
    const s = emptyStore();
    s.week = generateWeek(BUILTIN_RECIPES, { tsukurioki: true }, 9, '2026-12-07').week;
    s.checked = ['玉ねぎ'];
    s.stock = [{ id: 'x', name: '卵', qty: '6個', date: '2026-12-10', place: 'fridge' }];
    const back = restoreJson(backupJson(s, new Date('2026-12-01T00:00:00Z')));
    expect(back).toEqual(s);
    expect(restoreJson('{"app":"other","data":{}}')).toBeNull();
    expect(restoreJson('not json')).toBeNull();
  });
  it('期限の近い順', () => {
    expect(daysLeft('2026-12-03', '2026-12-01')).toBe(2);
    expect(daysLeft('2026-11-30', '2026-12-01')).toBe(-1);
    const list = sortStock([
      { id: '1', name: 'b', qty: '', date: '', place: 'fridge' },
      { id: '2', name: 'a', qty: '', date: '2026-12-05', place: 'fridge' },
      { id: '3', name: 'c', qty: '', date: '2026-12-02', place: 'fridge' },
    ]);
    expect(list.map((x) => x.id)).toEqual(['3', '2', '1']);
  });
});
