import { describe, expect, it } from 'vitest';
import { parseTargetKB, searchTarget } from '../src/lib/target.ts';

/** 画質 q・縮小率 s のときのバイト数を返す偽の書き出し（画質と面積に比例して大きくなる） */
const fake = (base: number, floor = 0) => {
  const calls: Array<[number, number]> = [];
  const fn = async (q: number, s: number) => {
    calls.push([q, s]);
    return { size: Math.round(floor * s * s + base * s * s * q * q), q, s };
  };
  return { fn, calls };
};

describe('searchTarget（目標サイズの探索）', () => {
  it('上限の画質で収まれば 1 回で終わる', async () => {
    const f = fake(100_000);
    const r = await searchTarget(f.fn, { target: 200_000, maxQuality: 0.8, allowShrink: true, lossy: true });
    expect(r.ok).toBe(true);
    expect(r.quality).toBe(0.8);
    expect(r.scale).toBe(1);
    expect(r.tries).toBe(1);
  });

  it('収まる中でいちばん高い画質を選ぶ（目標を超えない）', async () => {
    const f = fake(1_000_000);
    const r = await searchTarget(f.fn, { target: 200_000, maxQuality: 0.9, allowShrink: true, lossy: true });
    expect(r.ok).toBe(true);
    expect(r.best.size).toBeLessThanOrEqual(200_000);
    // 理論上の最大は sqrt(0.2) ≒ 0.447。二分探索なので 0.03 以内
    expect(r.quality).toBeGreaterThan(0.41);
    expect(r.quality).toBeLessThanOrEqual(0.45);
    expect(r.scale).toBe(1);
    expect(r.tries).toBeLessThanOrEqual(9);
  });

  it('最低画質でも収まらないときは縮小する', async () => {
    const f = fake(1_000_000, 2_000_000);
    const r = await searchTarget(f.fn, { target: 200_000, maxQuality: 0.8, allowShrink: true, lossy: true });
    expect(r.ok).toBe(true);
    expect(r.scale).toBeLessThan(1);
    expect(r.best.size).toBeLessThanOrEqual(200_000);
  });

  it('縮小を許可しないと、最低画質の結果を「収まらない」として返す', async () => {
    const f = fake(1_000_000, 2_000_000);
    const r = await searchTarget(f.fn, { target: 200_000, maxQuality: 0.8, allowShrink: false, lossy: true });
    expect(r.ok).toBe(false);
    expect(r.scale).toBe(1);
    expect(r.quality).toBe(0.05);
  });

  it('PNG（画質がきかない）は画質を探さず縮小だけ', async () => {
    const calls: number[] = [];
    const fn = async (q: number, s: number) => {
      calls.push(q);
      return { size: Math.round(800_000 * s * s) };
    };
    const r = await searchTarget(fn, { target: 200_000, maxQuality: 0.8, allowShrink: true, lossy: false });
    expect(r.ok).toBe(true);
    expect(r.scale).toBeLessThanOrEqual(0.5);
    expect(new Set(calls)).toEqual(new Set([0.8]));
  });
});

describe('parseTargetKB', () => {
  it('いろいろな書き方', () => {
    expect(parseTargetKB('200')).toBe(200);
    expect(parseTargetKB('200KB')).toBe(200);
    expect(parseTargetKB('２００ｋｂ')).toBe(200);
    expect(parseTargetKB('1.5MB')).toBe(1500);
    expect(parseTargetKB('1,000 kb')).toBe(1000);
    expect(parseTargetKB('2メガ')).toBe(2000);
  });
  it('不正な値', () => {
    expect(parseTargetKB('')).toBeNull();
    expect(parseTargetKB('abc')).toBeNull();
    expect(parseTargetKB('1')).toBeNull();
  });
});
