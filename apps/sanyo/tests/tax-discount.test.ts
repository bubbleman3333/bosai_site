import { describe, expect, it } from 'vitest';
import { exclusiveCandidates, fromExclusive, fromInclusive, invoice } from '../src/lib/tax.ts';
import { discount, originalPrice } from '../src/lib/discount.ts';
import { rat } from '../src/lib/num.ts';

describe('消費税: 税抜 → 税込', () => {
  it.each([
    [1000, 10, 'floor', 100, 1100],
    [1000, 8, 'floor', 80, 1080],
    [98, 10, 'floor', 9, 107],
    [98, 10, 'round', 10, 108],
    [98, 10, 'ceil', 10, 108],
    [98, 8, 'floor', 7, 105],
    [98, 8, 'round', 8, 106],
    [94, 8, 'round', 8, 102], // 7.52 → 8
    [106, 8, 'round', 8, 114], // 8.48 → 8
    [0, 10, 'ceil', 0, 0],
  ] as const)('%s 円（%s%%・%s）→ 税 %s 円・税込 %s 円', (base, rate, mode, tax, total) => {
    expect(fromExclusive(base, rate, mode)).toEqual({ base, tax, total });
  });
});

describe('消費税: 税込 → 税抜', () => {
  it.each([
    [1100, 10, 'floor', 100, 1000],
    [1080, 8, 'floor', 80, 1000],
    [1000, 10, 'floor', 90, 910],
    [1000, 10, 'round', 91, 909],
    [1000, 10, 'ceil', 91, 909],
    [1000, 8, 'floor', 74, 926],
    [1000, 8, 'round', 74, 926],
    [1000, 8, 'ceil', 75, 925],
  ] as const)('%s 円（%s%%・%s）→ 内税 %s 円・税抜 %s 円', (total, rate, mode, tax, base) => {
    expect(fromInclusive(total, rate, mode)).toEqual({ base, tax, total });
  });
});

describe('税込額になる税抜価格の逆算', () => {
  it('ちょうど 1 つ', () => {
    expect(exclusiveCandidates(1100, 10, 'floor')).toEqual([1000]);
    expect(exclusiveCandidates(1000, 10, 'round')).toEqual([909]);
  });
  it('切り捨てでは税込 1,000 円になる税抜価格は無い（909 円 → 999 円、910 円 → 1,001 円）', () => {
    expect(exclusiveCandidates(1000, 10, 'floor')).toEqual([]);
  });
  it('候補は外税で計算すると必ず元の税込額になる', () => {
    for (const mode of ['floor', 'round', 'ceil'] as const)
      for (const rate of [8, 10])
        for (let t = 0; t < 3000; t += 7) for (const p of exclusiveCandidates(t, rate, mode)) expect(fromExclusive(p, rate, mode).total).toBe(t);
  });
});

describe('複数品目（インボイス: 税率ごとに 1 回端数処理）', () => {
  const items = [
    { name: 'A', price: 98, qty: 1, rate: 10 },
    { name: 'B', price: 98, qty: 1, rate: 10 },
    { name: 'C', price: 98, qty: 1, rate: 8 },
    { name: 'D', price: 98, qty: 1, rate: 8 },
  ];
  it('外税・切り捨て: 10% 対象 196 円 → 19 円、8% 対象 196 円 → 15 円', () => {
    const r = invoice(items, 'exclusive', 'floor');
    expect(r.groups).toEqual([
      { rate: 10, sum: 196, base: 196, tax: 19, total: 215, count: 2 },
      { rate: 8, sum: 196, base: 196, tax: 15, total: 211, count: 2 },
    ]);
    expect(r.base).toBe(392);
    expect(r.tax).toBe(34);
    expect(r.total).toBe(426);
    // 品目ごとに端数処理すると 9+9+7+7 = 32 円（インボイスでは不可）
    expect(r.perItemTax).toBe(32);
  });
  it('内税: 税率ごとの税込合計から内消費税を出す', () => {
    const r = invoice(
      [
        { name: 'おにぎり', price: 150, qty: 2, rate: 8 },
        { name: '日用品', price: 330, qty: 1, rate: 10 },
      ],
      'inclusive',
      'floor',
    );
    expect(r.total).toBe(630);
    expect(r.groups.find((g) => g.rate === 8)).toMatchObject({ sum: 300, tax: 22, base: 278 });
    expect(r.groups.find((g) => g.rate === 10)).toMatchObject({ sum: 330, tax: 30, base: 300 });
    expect(r.tax).toBe(52);
  });
  it('数量は単価 × 数量で合計してから端数処理', () => {
    const r = invoice([{ name: 'x', price: 33, qty: 3, rate: 10 }], 'exclusive', 'floor');
    expect(r.tax).toBe(9); // 99 × 10% = 9.9 → 9
    expect(r.lines[0].amount).toBe(99);
  });
  it('品目なし', () => {
    expect(invoice([], 'exclusive', 'floor')).toMatchObject({ base: 0, tax: 0, total: 0, groups: [] });
  });
  it('合計 = 税抜 + 税 が常に成り立つ', () => {
    for (let s = 1; s < 200; s++) {
      const it = [
        { name: 'a', price: s * 7, qty: 1 + (s % 3), rate: 10 },
        { name: 'b', price: s * 13, qty: 1, rate: 8 },
      ];
      for (const mode of ['exclusive', 'inclusive'] as const) {
        const r = invoice(it, mode, 'round');
        expect(r.base + r.tax).toBe(r.total);
      }
    }
  });
});

describe('割引', () => {
  it('30% オフのあと さらに 10% オフ → 6,300 円（合計 37% オフ。40% ではない）', () => {
    const r = discount(10000, [
      { kind: 'pct', value: rat(30n) },
      { kind: 'pct', value: rat(10n) },
    ], 'floor', null);
    expect(r.final).toBe(6300);
    expect(r.off).toBe(3700);
    expect(r.offRate).toEqual(rat(37n, 100n));
    expect(r.naiveRate).toEqual(rat(2n, 5n));
  });
  it('◯割引と円引きの組み合わせ', () => {
    const r = discount(5000, [
      { kind: 'wari', value: rat(2n) },
      { kind: 'yen', value: rat(500n) },
    ], 'floor', null);
    expect(r.stages.map((s) => s.after)).toEqual([4000, 3500]);
  });
  it('値引き額の端数処理', () => {
    expect(discount(999, [{ kind: 'pct', value: rat(15n) }], 'floor', null).final).toBe(850); // 149.85 → 149
    expect(discount(999, [{ kind: 'pct', value: rat(15n) }], 'round', null).final).toBe(849);
    expect(discount(999, [{ kind: 'pct', value: rat(15n) }], 'ceil', null).final).toBe(849);
  });
  it('ポイント還元込みの実質価格（ポイントは切り捨て）', () => {
    const r = discount(10000, [{ kind: 'pct', value: rat(30n) }, { kind: 'pct', value: rat(10n) }], 'floor', rat(10n));
    expect(r.points).toBe(630);
    expect(r.real).toBe(5670);
    expect(r.realRate).toEqual(rat(433n, 1000n));
    expect(discount(999, [], 'floor', rat(1n)).points).toBe(9);
    expect(discount(1000, [], 'floor', rat(15n, 10n)).points).toBe(15); // 1.5%
  });
  it('円引きが価格を超えても 0 円まで', () => {
    expect(discount(300, [{ kind: 'yen', value: rat(500n) }], 'floor', null).final).toBe(0);
  });
  it('元値の逆算', () => {
    expect(originalPrice(700, rat(3n, 10n), 'round').candidates).toEqual([1000]);
    // 切り捨てだと 999 円の 30% オフ（299.7 → 299 円引き）も 700 円
    expect(originalPrice(700, rat(3n, 10n), 'floor').candidates).toEqual([999, 1000]);
    expect(originalPrice(700, rat(3n, 10n), 'floor').exact).toEqual(rat(1000n));
    expect(originalPrice(100, rat(1n), 'floor').candidates).toEqual([]);
  });
});
