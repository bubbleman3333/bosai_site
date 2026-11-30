import { describe, expect, it } from 'vitest';
import { calcFee, calcResult, compareAll, formatPermille, formatYen, reversePrice } from '../../src/core/calc';
import { DEFAULT_PLATFORMS } from '../../src/core/platforms';
import type { CalcInput, PlatformConfig, Rounding } from '../../src/core/types';

const mercari = DEFAULT_PLATFORMS[0];
const rakuma = DEFAULT_PLATFORMS[1];
const yahoo = DEFAULT_PLATFORMS[2];
const base: CalcInput = { price: 3000, cost: 1000, shipping: 210, otherCost: 0, sellerPaysShipping: true };

describe('calcFee', () => {
  it('rounds with integer arithmetic', () => {
    expect(calcFee(3000, 100)).toBe(300);
    expect(calcFee(333, 100, 'floor')).toBe(33);
    expect(calcFee(333, 100, 'round')).toBe(33);
    expect(calcFee(335, 100, 'round')).toBe(34);
    expect(calcFee(331, 100, 'ceil')).toBe(34);
    expect(calcFee(330, 100, 'ceil')).toBe(33);
  });
  it('handles 4.5% without float error', () => {
    expect(calcFee(1000, 45)).toBe(45);
    expect(calcFee(1999, 45)).toBe(89);
    for (let p = 1; p < 5000; p++) {
      expect(calcFee(p, 45)).toBe(Math.floor((p * 45) / 1000));
    }
  });
});

describe('calcResult', () => {
  it('matches acceptance criterion 3 (mercari)', () => {
    expect(calcResult(base, mercari)).toEqual({
      fee: 300,
      shipping: 210,
      payout: 2490,
      profit: 1490,
      marginPermille: 497,
      isLoss: false,
    });
    expect(formatPermille(497)).toBe('49.7%');
  });
  it('matches acceptance criterion 4 (yahoo)', () => {
    const r = calcResult(base, yahoo)!;
    expect([r.fee, r.payout, r.profit]).toEqual([150, 2640, 1640]);
  });
  it('treats shipping as 0 when buyer pays', () => {
    const r = calcResult({ ...base, sellerPaysShipping: false }, mercari)!;
    expect(r.shipping).toBe(0);
    expect(r.payout).toBe(2700);
  });
  it('treats empty cost as 0 (caller passes 0)', () => {
    expect(calcResult({ ...base, cost: 0 }, mercari)!.profit).toBe(2490);
  });
  it('flags losses', () => {
    const r = calcResult({ price: 300, cost: 0, shipping: 750, otherCost: 0, sellerPaysShipping: true }, mercari)!;
    expect(r.profit).toBeLessThan(0);
    expect(r.isLoss).toBe(true);
    expect(r.marginPermille).toBe(-1600);
  });
  it('returns null for invalid inputs', () => {
    for (const price of [0, -1, Number.NaN, 1.5, 10_000_000]) {
      expect(calcResult({ ...base, price }, mercari)).toBeNull();
    }
    expect(calcResult({ ...base, cost: -1 }, mercari)).toBeNull();
    expect(calcResult({ ...base, shipping: 1.2 }, mercari)).toBeNull();
    expect(calcResult({ ...base, otherCost: Number.NaN }, mercari)).toBeNull();
  });
  it('accepts the upper bound', () => {
    expect(calcResult({ ...base, price: 9_999_999 }, mercari)).not.toBeNull();
  });
});

describe('compareAll', () => {
  it('returns 3 rows and exactly one best', () => {
    const rows = compareAll(base, DEFAULT_PLATFORMS)!;
    expect(rows).toHaveLength(3);
    expect(rows.filter((r) => r.best)).toHaveLength(1);
    expect(rows.find((r) => r.best)!.platform.id).toBe('yahoo');
  });
  it('picks the first on ties', () => {
    const same = DEFAULT_PLATFORMS.map((p) => ({ ...p, feePermille: 100 }));
    const rows = compareAll(base, same)!;
    expect(rows.findIndex((r) => r.best)).toBe(0);
  });
  it('returns null for invalid input', () => {
    expect(compareAll({ ...base, price: 0 }, DEFAULT_PLATFORMS)).toBeNull();
  });
});

describe('reversePrice', () => {
  const roundings: Rounding[] = ['floor', 'round', 'ceil'];
  const platforms: PlatformConfig[] = [mercari, rakuma, yahoo, { ...rakuma, feePermille: 45 }];
  for (const p of platforms) {
    for (const rounding of roundings) {
      it(`gives the minimum price for ${p.id} ${p.feePermille}‰ ${rounding}`, () => {
        const platform = { ...p, rounding };
        for (const targetProfit of [1000, 0, 1, 777, 12345, -100]) {
          const input = { cost: 1000, shipping: 210, otherCost: 30, sellerPaysShipping: true, targetProfit };
          const price = reversePrice(input, platform)!;
          expect(price).not.toBeNull();
          expect(calcResult({ ...input, price }, platform)!.profit).toBeGreaterThanOrEqual(targetProfit);
          if (price > 1) {
            expect(calcResult({ ...input, price: price - 1 }, platform)!.profit).toBeLessThan(targetProfit);
          }
        }
      });
    }
  }
  it('returns null when unreachable', () => {
    const input = { cost: 0, shipping: 0, otherCost: 0, sellerPaysShipping: true, targetProfit: 9_999_999 };
    expect(reversePrice(input, mercari)).toBeNull();
    expect(reversePrice({ ...input, targetProfit: 1.5 }, mercari)).toBeNull();
  });
});

describe('formatters', () => {
  it('formats yen and permille', () => {
    expect(formatYen(2490)).toBe('¥2,490');
    expect(formatYen(-50)).toBe('-¥50');
    expect(formatPermille(-16)).toBe('-1.6%');
    expect(formatPermille(0)).toBe('0.0%');
  });
});
