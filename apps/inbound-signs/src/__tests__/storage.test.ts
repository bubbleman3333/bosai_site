import { afterEach, describe, expect, it, vi } from 'vitest';
import { load, remove, save } from '../lib/storage';

function fakeStorage(init: Record<string, string> = {}) {
  const data = new Map(Object.entries(init));
  return {
    getItem: (k: string) => (data.has(k) ? data.get(k)! : null),
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
    data,
  };
}

const asNumber = (v: unknown) => (typeof v === 'number' ? v : null);

afterEach(() => vi.unstubAllGlobals());

describe('storage', () => {
  it('保存して読める', () => {
    const ls = fakeStorage();
    vi.stubGlobal('window', { localStorage: ls });
    save('k', 42);
    expect(load('k', 0, asNumber)).toBe(42);
    remove('k');
    expect(load('k', 7, asNumber)).toBe(7);
  });

  it('壊れた JSON・validate が null のときは既定値', () => {
    vi.stubGlobal('window', { localStorage: fakeStorage({ a: '{not json', b: '"str"' }) });
    expect(load('a', 1, asNumber)).toBe(1);
    expect(load('b', 2, asNumber)).toBe(2);
  });

  it('localStorage が例外を投げても落ちない', () => {
    const boom = () => {
      throw new Error('SecurityError');
    };
    vi.stubGlobal('window', { localStorage: { getItem: boom, setItem: boom, removeItem: boom } });
    expect(load('x', 3, asNumber)).toBe(3);
    expect(() => save('x', 1)).not.toThrow();
    expect(() => remove('x')).not.toThrow();
  });

  it('window がない環境でも落ちない', () => {
    vi.stubGlobal('window', undefined);
    expect(load('x', 5, asNumber)).toBe(5);
    expect(() => save('x', 1)).not.toThrow();
  });
});
