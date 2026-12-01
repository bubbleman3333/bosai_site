import { describe, expect, it } from 'vitest';
import { addRung, generateAmida, isValidAmida, permutation, trace, type Amida } from '../src/lib/amida.ts';

describe('あみだくじ', () => {
  it('どんな横線でも結果は全単射（全員が別々の結果にたどり着く）', () => {
    for (let n = 1; n <= 30; n++) {
      for (let rep = 0; rep < 15; rep++) {
        const a = generateAmida(n, { density: [0.1, 0.4, 0.7][rep % 3] });
        expect(isValidAmida(a)).toBe(true);
        const p = permutation(a);
        expect([...p].sort((x, y) => x - y)).toEqual(Array.from({ length: n }, (_, i) => i));
      }
    }
  });

  it('すべてのすき間に横線が最低 1 本ある', () => {
    for (let rep = 0; rep < 50; rep++) {
      const a = generateAmida(8, { density: 0.1 });
      for (let g = 0; g < 7; g++) expect(a.rungs.some((r) => r.gap === g), `gap ${g}`).toBe(true);
    }
  });

  it('横線を足しても全単射のまま・同じ段で隣り合わない', () => {
    let a = generateAmida(6);
    for (let i = 0; i < 40; i++) {
      a = addRung(a);
      expect(isValidAmida(a)).toBe(true);
      expect(new Set(permutation(a)).size).toBe(6);
    }
  });

  it('たどる経路: 横線で隣に移り、最後の列が結果', () => {
    const a: Amida = { n: 3, levels: 4, rungs: [{ level: 0, gap: 0 }, { level: 2, gap: 1 }] };
    expect(trace(a, 0).end).toBe(2);
    expect(trace(a, 1).end).toBe(0);
    expect(trace(a, 2).end).toBe(1);
    const p = trace(a, 0).path;
    expect(p[0]).toEqual({ col: 0, level: -1 });
    expect(p[p.length - 1]).toEqual({ col: 2, level: 4 });
    expect(isValidAmida({ n: 3, levels: 4, rungs: [{ level: 1, gap: 0 }, { level: 1, gap: 1 }] })).toBe(false);
  });

  it('結果はいろいろな並びになる（いつも同じではない）', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) seen.add(permutation(generateAmida(4)).join(','));
    expect(seen.size).toBeGreaterThan(10);
  });
});
