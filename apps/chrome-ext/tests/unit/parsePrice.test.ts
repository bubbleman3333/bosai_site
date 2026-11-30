import { describe, expect, it } from 'vitest';
import { parseAmountInput, parsePrice } from '../../src/core/parsePrice';

describe('parsePrice', () => {
  const cases: [string, number | null][] = [
    ['¥12,800', 12800],
    ['￥12,800', 12800],
    ['１，５００円（税込）', 1500],
    ['3.5万円', 35000],
    ['1万2千円', null],
    ['価格: 980 円 送料込み', 980],
    ['abc', null],
    ['', null],
    ['0', null],
    ['12,800〜15,000', 12800],
    ['１２８００', 12800],
    ['10,000,000円', null],
    ['税込 2,980円', 2980],
  ];
  for (const [input, expected] of cases) {
    it(`${JSON.stringify(input)} → ${expected}`, () => {
      expect(parsePrice(input)).toBe(expected);
    });
  }
  it('handles null/undefined', () => {
    expect(parsePrice(undefined)).toBeNull();
    expect(parsePrice(null)).toBeNull();
  });
});

describe('parseAmountInput', () => {
  it('normalizes full-width digits and separators', () => {
    expect(parseAmountInput('３０００', 0)).toBe(3000);
    expect(parseAmountInput('1,000', 0)).toBe(1000);
    expect(parseAmountInput('', 0)).toBe(0);
    expect(Number.isNaN(parseAmountInput('1.5', 0))).toBe(true);
    expect(Number.isNaN(parseAmountInput('abc', 0))).toBe(true);
  });
});
