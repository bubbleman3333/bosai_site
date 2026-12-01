import { describe, expect, it } from 'vitest';
import { randFloat, randInt, randRange, sampleIndices, seqSource, shuffle, weightedIndex, cryptoSource } from '../src/lib/rng.ts';

/** カイ二乗値（期待度数 expected の一様分布との比較） */
function chi2(counts: number[], expected: number[]): number {
  return counts.reduce((s, c, i) => s + (c - expected[i]) ** 2 / expected[i], 0);
}
/**
 * 自由度 df のカイ二乗分布の上側 0.1% 点のおおよそ（Wilson–Hilferty 近似）。
 * 本物の乱数（crypto）を使うので、これを超えるのは 1000 回に 1 回程度。偏りがあれば大きく超える。
 */
function chi2Crit(df: number, z = 3.09): number {
  const a = 2 / (9 * df);
  return df * (1 - a + z * Math.sqrt(a)) ** 3;
}

describe('乱数（crypto.getRandomValues）', () => {
  it('randInt は範囲内で、6 面・10 面・7 面とも偏りがない（カイ二乗検定 有意水準 0.1%）', () => {
    for (const n of [6, 10, 7, 3]) {
      const N = 60000;
      const counts = new Array(n).fill(0);
      for (let i = 0; i < N; i++) {
        const v = randInt(n);
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThan(n);
        counts[v]++;
      }
      expect(chi2(counts, new Array(n).fill(N / n))).toBeLessThan(chi2Crit(n - 1));
    }
  });

  it('棄却法: 2^32 を割り切れない範囲の端数は捨てて引き直す（剰余の偏りが出ない）', () => {
    // n = 3: limit = 2^32 - (2^32 % 3) = 4294967295。4294967295 は捨てて次の値を使う
    const src = seqSource([4294967295, 5]);
    expect(randInt(3, src)).toBe(5 % 3);
    expect(randInt(1, src)).toBe(0);
    expect(() => randInt(0)).toThrow();
  });

  it('randRange は両端を含み、大きな範囲（2^32 超）も扱える', () => {
    const seen = new Set<number>();
    for (let i = 0; i < 2000; i++) seen.add(randRange(1, 3));
    expect([...seen].sort()).toEqual([1, 2, 3]);
    for (let i = 0; i < 200; i++) {
      const v = randRange(0, 2 ** 40);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(2 ** 40);
      expect(Number.isInteger(v)).toBe(true);
    }
  });

  it('randFloat は 0 以上 1 未満', () => {
    for (let i = 0; i < 1000; i++) {
      const f = randFloat();
      expect(f).toBeGreaterThanOrEqual(0);
      expect(f).toBeLessThan(1);
    }
  });

  it('shuffle は並べ替えるだけで要素を変えず、各要素がどの位置にも同じくらい来る', () => {
    const arr = ['a', 'b', 'c', 'd', 'e'];
    const N = 50000;
    const pos = arr.map(() => new Array(arr.length).fill(0));
    for (let i = 0; i < N; i++) {
      const s = shuffle(arr);
      expect([...s].sort()).toEqual(arr);
      s.forEach((x, p) => pos[arr.indexOf(x)][p]++);
    }
    expect(arr).toEqual(['a', 'b', 'c', 'd', 'e']); // 元の配列は変えない
    for (const row of pos) expect(chi2(row, new Array(arr.length).fill(N / arr.length))).toBeLessThan(chi2Crit(arr.length - 1));
  });

  it('3 要素の並び 6 通りがすべて同じくらい出る（Fisher–Yates の一様性）', () => {
    const N = 60000;
    const counts = new Map<string, number>();
    for (let i = 0; i < N; i++) {
      const k = shuffle([1, 2, 3]).join('');
      counts.set(k, (counts.get(k) ?? 0) + 1);
    }
    expect(counts.size).toBe(6);
    expect(chi2([...counts.values()], new Array(6).fill(N / 6))).toBeLessThan(chi2Crit(5));
  });

  it('重みつき抽選は重みに比例する（1:2:3:0 → 0 は出ない）', () => {
    const w = [1, 2, 3, 0];
    const N = 60000;
    const counts = [0, 0, 0, 0];
    for (let i = 0; i < N; i++) counts[weightedIndex(w)]++;
    expect(counts[3]).toBe(0);
    expect(chi2(counts.slice(0, 3), [N / 6, (2 * N) / 6, (3 * N) / 6])).toBeLessThan(chi2Crit(2));
    expect(weightedIndex([0, 0])).toBe(-1);
    // 小数の重み
    const c2 = [0, 0];
    for (let i = 0; i < 40000; i++) c2[weightedIndex([0.5, 1.5])]++;
    expect(chi2(c2, [10000, 30000])).toBeLessThan(chi2Crit(1));
  });

  it('重複なしで k 人を選ぶ（重複しない・k 人ちょうど・各人が選ばれる確率は k/n）', () => {
    const n = 8;
    const k = 3;
    const N = 40000;
    const counts = new Array(n).fill(0);
    for (let i = 0; i < N; i++) {
      const s = sampleIndices(n, k);
      expect(s).toHaveLength(k);
      expect(new Set(s).size).toBe(k);
      s.forEach((x) => counts[x]++);
    }
    expect(chi2(counts, new Array(n).fill((N * k) / n))).toBeLessThan(chi2Crit(n - 1));
    expect(sampleIndices(3, 10)).toHaveLength(3);
    expect(sampleIndices(3, 0)).toEqual([]);
  });

  it('口数（重み）つきの重複なし抽選: 1 人目は口数に比例し、口数 0 の人は残りが 0 だけのときに等確率', () => {
    const N = 30000;
    const first = [0, 0, 0];
    for (let i = 0; i < N; i++) first[sampleIndices(3, 1, [1, 1, 2])[0]]++;
    expect(chi2(first, [N / 4, N / 4, N / 2])).toBeLessThan(chi2Crit(2));
    const all = sampleIndices(3, 3, [0, 1, 0]);
    expect(all[0]).toBe(1);
    expect(new Set(all).size).toBe(3);
  });

  it('既定の乱数源は crypto.getRandomValues（Math.random を使わない）', () => {
    const orig = Math.random;
    Math.random = () => {
      throw new Error('Math.random を使っている');
    };
    try {
      expect(() => {
        for (let i = 0; i < 200; i++) cryptoSource();
        shuffle([1, 2, 3, 4]);
        weightedIndex([1, 2]);
        randFloat();
      }).not.toThrow();
    } finally {
      Math.random = orig;
    }
  });
});
