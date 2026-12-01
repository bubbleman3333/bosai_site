import { beforeEach, describe, expect, it } from 'vitest';
import { loadInputs, parseInputs, rememberInputs, restoreParams } from '../src/lib/storage.ts';

const mem = new Map<string, string>();
beforeEach(() => {
  mem.clear();
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, v),
    removeItem: (k: string) => void mem.delete(k),
  };
});

describe('前回の入力の保存と復元', () => {
  it('保存して読み込める。既定値に戻したら保存値を消す', () => {
    rememberInputs('a', { x: '5', y: '' }, { x: '1', y: '' });
    expect(loadInputs()).toEqual({ a: { x: '5', y: '' } });
    rememberInputs('b', { z: '2' }, { z: '0' });
    expect(Object.keys(loadInputs()).sort()).toEqual(['a', 'b']);
    rememberInputs('a', { x: '1', y: '' }, { x: '1', y: '' });
    expect(loadInputs()).toEqual({ b: { z: '2' } });
  });

  it('壊れた値は捨てる', () => {
    expect(parseInputs(null)).toEqual({});
    expect(parseInputs([1, 2])).toEqual({});
    expect(parseInputs({ a: 'x', b: [1], c: { k: 1, m: 'ok' } })).toEqual({ c: { m: 'ok' } });
    expect(parseInputs({ a: { k: 'x'.repeat(2000) } }).a.k).toHaveLength(500);
    mem.set('hizuke:v1:inputs', '{壊れた');
    expect(loadInputs()).toEqual({});
  });

  it('復元は既定値にある項目だけを重ねる', () => {
    expect(restoreParams({ x: '1', y: '2' }, { x: '9', z: '7' })).toEqual({ x: '9', y: '2' });
    expect(restoreParams({ x: '1' }, undefined)).toEqual({ x: '1' });
  });
});
