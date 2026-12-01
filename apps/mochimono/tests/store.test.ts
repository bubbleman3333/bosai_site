import { describe, expect, it } from 'vitest';
import { emptyStore, sanitize, toggleForgot } from '../src/core/store.ts';

describe('保存データ', () => {
  it('壊れた値は空のデータ', () => {
    expect(sanitize(null)).toEqual(emptyStore());
    expect(sanitize('x')).toEqual(emptyStore());
  });
  it('読める分だけ読み、知らないカテゴリ・不正な値を直す', () => {
    const s = sanitize({
      current: 'l1',
      lists: [{ id: 'l1', title: 'A', kind: 'todo', date: '2027-01-01', cats: [{ id: 'a', name: 'A' }], items: [{ id: 'i', name: 'x', cat: 'zzz', qty: 2.6, done: 'yes', due: 3 }, { bad: 1 }] }, { nope: 1 }],
      myTemplates: [{ id: 't', name: 'T', items: [{ id: 'i', name: 'y', cat: 'q', qty: 1, done: true }] }],
      forgot: [{ name: 'n', tpl: 'ryokou', cat: 'other' }, { name: 1 }],
      settings: { theme: 'dark', hideDone: true, sort: 'weird' },
    });
    expect(s.lists.length).toBe(1);
    expect(s.lists[0].items).toEqual([{ id: 'i', name: 'x', cat: 'a', qty: 3, unit: '', done: false, due: 3 }]);
    expect(s.current).toBe('l1');
    expect(s.myTemplates[0].items[0]).not.toHaveProperty('done');
    expect(s.forgot.length).toBe(1);
    expect(s.settings).toEqual({ theme: 'dark', hideDone: true, sort: 'manual' });
  });
  it('毎回忘れる物の付け外し', () => {
    let f = toggleForgot([], '日傘', 'ryokou', 'other', true);
    f = toggleForgot(f, '日傘', 'ryokou', 'other', true);
    expect(f.length).toBe(1);
    expect(toggleForgot(f, '日傘', 'ryokou', 'other', false)).toEqual([]);
  });
});
