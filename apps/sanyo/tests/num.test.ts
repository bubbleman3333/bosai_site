import { describe, expect, it } from 'vitest';
import { allocate, divRound, evalExpr, fmtRat, formatInputNumber, isExpression, parseDecimal, parseYen, rat, ratToString, yen, yenJa } from '../src/lib/num.ts';

const v = (s: string) => {
  const r = evalExpr(s);
  return r ? ratToString(r, 6) : null;
};

describe('端数処理（divRound）', () => {
  it.each([
    [10n, 3n, 'floor', 3n],
    [10n, 3n, 'round', 3n],
    [10n, 3n, 'ceil', 4n],
    [5n, 2n, 'round', 3n],
    [5n, 2n, 'floor', 2n],
    [-5n, 2n, 'round', -3n], // 0 から遠ざける
    [-5n, 2n, 'floor', -2n], // 0 に近づける（切り捨て）
    [-5n, 2n, 'ceil', -3n],
    [6n, 3n, 'ceil', 2n], // 割り切れるときは変わらない
  ] as const)('%s ÷ %s（%s）= %s', (n, d, mode, want) => {
    expect(divRound(n, d, mode)).toBe(want);
  });
  it('分母が負でも同じ', () => {
    expect(divRound(5n, -2n, 'round')).toBe(-3n);
  });
});

describe('有理数で誤差を出さない', () => {
  it('0.1 + 0.2 = 0.3（浮動小数点ならずれる）', () => {
    expect(v('0.1+0.2')).toBe('0.3');
  });
  it('1.1 × 3 = 3.3', () => {
    expect(v('1.1*3')).toBe('3.3');
  });
  it('parseDecimal', () => {
    expect(parseDecimal('1.25')).toEqual(rat(5n, 4n));
    expect(parseDecimal('-3')).toEqual(rat(-3n));
    expect(parseDecimal('.5')).toEqual(rat(1n, 2n));
    expect(parseDecimal('abc')).toBeNull();
    expect(parseDecimal('')).toBeNull();
  });
});

describe('電卓入力（evalExpr）', () => {
  it.each([
    ['1200+800', '2000'],
    ['１２００＋８００', '2000'],
    ['1,980×3', '5940'],
    ['1980*3', '5940'],
    ['(1000-200)/4', '200'],
    ['3万5千', '35000'],
    ['1.5万', '15000'],
    ['2億', '200000000'],
    ['3万', '30000'],
    ['12%', '0.12'],
    ['10000-10%', '9999.9'], // % は 0.1 として扱う（電卓の「%」とは違う）
    ['-500+1000', '500'],
    ['2*-3', '-6'],
    ['1,000円', '1000'],
    ['  1 000 ', '1000'],
  ])('%s = %s', (s, want) => {
    expect(v(s)).toBe(want);
  });
  it.each(['', '1+', '1/0', '(1+2', 'abc', '1..2', '+'])('読めない: %j', (s) => {
    expect(evalExpr(s)).toBeNull();
  });
  it('割り切れない割り算も分数のまま', () => {
    expect(evalExpr('1000/3')).toEqual(rat(1000n, 3n));
  });
  it('式かどうか', () => {
    expect(isExpression('1200+800')).toBe(true);
    expect(isExpression('3万')).toBe(true);
    expect(isExpression('1,200')).toBe(false);
    expect(isExpression('-500')).toBe(false);
  });
  it('parseYen は四捨五入した整数円', () => {
    expect(parseYen('1000/3')).toBe(333);
    expect(parseYen('2000/3')).toBe(667);
    expect(parseYen('')).toBeNull();
    expect(parseYen('x')).toBeNull();
  });
});

describe('表示', () => {
  it('円・3 桁区切り', () => {
    expect(yen(1234567)).toBe('1,234,567円');
    expect(yenJa(123456789)).toBe('1億2,345万6,789円');
    expect(yenJa(30000000)).toBe('3,000万円');
    expect(yenJa(9999)).toBe('9,999円');
  });
  it('fmtRat', () => {
    expect(fmtRat(rat(1000n, 3n), 2)).toBe('333.33');
    expect(fmtRat(rat(-1n, 8n), 2)).toBe('−0.13');
    expect(fmtRat(rat(1234567n), 2)).toBe('1,234,567');
  });
  it('入力欄の整形', () => {
    expect(formatInputNumber('1234567')).toBe('1,234,567');
    expect(formatInputNumber('１２３４')).toBe('1,234');
    expect(formatInputNumber('1200+800')).toBe('1200+800');
    expect(formatInputNumber('1234.5')).toBe('1,234.5');
  });
});

describe('配分（最大剰余法）', () => {
  it('合計が一致する', () => {
    expect(allocate(100, [1, 1, 1])).toEqual([34, 33, 33]);
    expect(allocate(10, [3, 1])).toEqual([8, 2]);
    const r = allocate(1_000_000_007, [7, 11, 13]);
    expect(r.reduce((a, b) => a + b, 0)).toBe(1_000_000_007);
  });
});
