import { describe, expect, it } from 'vitest';
import { calcFee, calcResult, compareAll, formatPermille, formatYen, reversePrice } from '../src/core/calc.ts';
import { DEFAULT_PLATFORMS, MAX_PRICE, RAKUMA_RATE_CHOICES } from '../src/core/config.ts';
import { breakEvenPrice, nesageLadder, reversePriceByMargin, roundUpTo } from '../src/core/tools.ts';
import type { PlatformConfig, Rounding } from '../src/core/types.ts';

const [mercari, rakuma, yahoo] = DEFAULT_PLATFORMS;
const base = { cost: 0, shipping: 0, otherCost: 0, sellerPaysShipping: true };
const ROUNDINGS: Rounding[] = ['floor', 'round', 'ceil'];

describe('販売手数料の端数', () => {
  it('切り捨て・四捨五入・切り上げ', () => {
    expect(calcFee(1234, 100, 'floor')).toBe(123);
    expect(calcFee(1235, 100, 'round')).toBe(124); // 123.5 → 124
    expect(calcFee(1234, 100, 'round')).toBe(123); // 123.4 → 123
    expect(calcFee(1231, 100, 'ceil')).toBe(124);
    expect(calcFee(1230, 100, 'ceil')).toBe(123);
    expect(calcFee(999, 45, 'floor')).toBe(44); // 44.955
    expect(calcFee(999, 45, 'round')).toBe(45);
    expect(calcFee(999, 50, 'floor')).toBe(49); // Yahoo!フリマ 5%
  });
  it('メルカリ 3,000 円・送料 210 円・仕入れ 1,000 円', () => {
    const r = calcResult({ ...base, price: 3000, cost: 1000, shipping: 210 }, mercari)!;
    expect(r).toEqual({ fee: 300, shipping: 210, payout: 2490, profit: 1490, marginPermille: 497, isLoss: false });
    expect(formatPermille(r.marginPermille)).toBe('49.7%');
    expect(formatYen(r.payout)).toBe('¥2,490');
  });
  it('購入者負担（着払い）なら送料を引かない。赤字の判定', () => {
    expect(calcResult({ ...base, price: 1000, shipping: 700, sellerPaysShipping: false }, mercari)!.shipping).toBe(0);
    const loss = calcResult({ ...base, price: 500, cost: 400, shipping: 210 }, mercari)!;
    expect(loss.isLoss).toBe(true);
    expect(formatYen(loss.profit)).toBe('-¥160');
  });
  it('不正な入力は null', () => {
    expect(calcResult({ ...base, price: 0 }, mercari)).toBeNull();
    expect(calcResult({ ...base, price: 1.5 }, mercari)).toBeNull();
    expect(calcResult({ ...base, price: MAX_PRICE + 1 }, mercari)).toBeNull();
    expect(calcResult({ ...base, price: 100, cost: -1 }, mercari)).toBeNull();
  });
  it('3 サービス比較: 手取りがいちばん多いところに印', () => {
    const rows = compareAll({ ...base, price: 3000 }, DEFAULT_PLATFORMS)!;
    expect(rows.map((r) => r.result.fee)).toEqual([300, 300, 150]);
    expect(rows.filter((r) => r.best).map((r) => r.platform.id)).toEqual(['yahoo']);
  });
});

describe('逆算: 全サービス × 全端数で最小の販売価格', () => {
  const platforms: PlatformConfig[] = [];
  for (const p of DEFAULT_PLATFORMS) for (const rounding of ROUNDINGS) platforms.push({ ...p, rounding });
  for (const permille of RAKUMA_RATE_CHOICES) for (const rounding of ROUNDINGS) platforms.push({ ...rakuma, feePermille: permille, rounding });
  const cases = [
    { cost: 0, shipping: 0, otherCost: 0, target: 0 },
    { cost: 1000, shipping: 210, otherCost: 0, target: 500 },
    { cost: 1234, shipping: 750, otherCost: 55, target: 1999 },
    { cost: 0, shipping: 175, otherCost: 0, target: -100 },
    { cost: 37, shipping: 0, otherCost: 3, target: 7 },
  ];
  for (const p of platforms) {
    it(`${p.name} ${formatPermille(p.feePermille)} ${p.rounding}`, () => {
      for (const c of cases) {
        const input = { ...base, ...c, targetProfit: c.target };
        const price = reversePrice(input, p)!;
        expect(price).not.toBeNull();
        expect(calcResult({ ...input, price }, p)!.profit).toBeGreaterThanOrEqual(c.target);
        if (price > 1) expect(calcResult({ ...input, price: price - 1 }, p)!.profit).toBeLessThan(c.target);
        // 1 円ずつ全部確かめても、もっと安い価格はない
        for (let q = Math.max(1, price - 300); q < price; q++) expect(calcResult({ ...input, price: q }, p)!.profit).toBeLessThan(c.target);
      }
    });
  }
  it('上限内で届かない目標は null', () => {
    expect(reversePrice({ ...base, targetProfit: MAX_PRICE }, mercari)).toBeNull();
    expect(reversePrice({ ...base, targetProfit: 1.5 }, mercari)).toBeNull();
  });
  it('利益率で逆算: 条件を満たし、1 円下では満たさない', () => {
    for (const p of [mercari, rakuma, yahoo])
      for (const t of [0, 100, 300, 500]) {
        const input = { ...base, cost: 800, shipping: 210, targetPermille: t };
        const price = reversePriceByMargin(input, p)!;
        const ok = (x: number) => calcResult({ ...input, price: x }, p)!.profit * 1000 >= t * x;
        expect(ok(price)).toBe(true);
        expect(ok(price - 1)).toBe(false);
      }
    expect(reversePriceByMargin({ ...base, targetPermille: 950 }, mercari)).toBeNull();
  });
  it('キリのいい価格', () => {
    expect(roundUpTo(1234, 10)).toBe(1240);
    expect(roundUpTo(1200, 100)).toBe(1200);
    expect(roundUpTo(1201, 100)).toBe(1300);
  });
});

describe('値下げシミュレーション', () => {
  it('黒字の下限: その価格で利益 0 以上、1 円下では赤字', () => {
    for (const p of [mercari, rakuma, yahoo]) {
      const input = { ...base, cost: 1500, shipping: 750, otherCost: 30 };
      const be = breakEvenPrice(input, p)!;
      expect(calcResult({ ...input, price: be }, p)!.profit).toBeGreaterThanOrEqual(0);
      expect(calcResult({ ...input, price: be - 1 }, p)!.profit).toBeLessThan(0);
      const be300 = breakEvenPrice(input, p, 300)!;
      expect(calcResult({ ...input, price: be300 }, p)!.profit).toBeGreaterThanOrEqual(300);
      expect(calcResult({ ...input, price: be300 - 1 }, p)!.profit).toBeLessThan(300);
    }
    // メルカリ: 仕入れ 1500 + 送料 750 + 30 = 2280、手数料 10% → 2533 円で利益 0 円、2532 円で −1 円
    expect(breakEvenPrice({ ...base, cost: 1500, shipping: 750, otherCost: 30 }, mercari)).toBe(2533);
  });
  it('段階表: 高い順・重複なし・最低価格未満の印', () => {
    const rows = nesageLadder(1000, { ...base, cost: 300, shipping: 210 }, mercari);
    const prices = rows.map((r) => r.price);
    expect(prices).toEqual([...prices].sort((a, b) => b - a));
    expect(new Set(prices).size).toBe(prices.length);
    expect(rows[0]).toMatchObject({ price: 1000, cut: 0, label: 'いまの価格' });
    expect(rows.find((r) => r.price === 900)!.label).toMatch(/−100 円|−10%/);
    expect(rows.find((r) => r.price === 700)!.belowMin).toBe(false);
    expect(rows.find((r) => r.price === 0)).toBeUndefined();
    expect(nesageLadder(400, base, mercari).some((r) => r.belowMin)).toBe(true);
  });
});
