import { describe, expect, it } from 'vitest';
import { equalPayment, maxPrincipal, schedule, scheduleCsv, yearly } from '../src/lib/loan.ts';
import { deflate, monthsToTarget, requiredMonthly, simulate } from '../src/lib/savings.ts';
import { rat } from '../src/lib/num.ts';

const pct = (s: string) => {
  const [i, f = ''] = s.split('.');
  return rat(BigInt(i + f), 10n ** BigInt(f.length));
};

describe('ローン: 元利均等', () => {
  it('3,000 万円・年 1.5%・35 年 → 毎月 91,855 円', () => {
    expect(equalPayment(30_000_000, pct('1.5'), 420)).toBe(91_855);
  });
  it('金利 0% は元金 ÷ 回数（切り捨て、最終回で精算）', () => {
    expect(equalPayment(1_000_000, rat(0n), 3)).toBe(333_333);
    expect(schedule(1_000_000, rat(0n), 3, 'equal-payment').lastPayment).toBe(333_334);
  });
  it.each([
    [30_000_000, '1.5', 420],
    [35_000_000, '0.475', 420],
    [2_000_000, '3.9', 60],
    [1_000_000, '15', 36],
    [1_000_000, '0', 7],
    [50_000_000, '2.25', 600],
  ])('返済表の合計が一致（%s 円・%s%%・%s 回）', (p, r, n) => {
    const s = schedule(p, pct(r), n, 'equal-payment');
    expect(s.months).toBe(n);
    expect(s.totalPrincipal).toBe(p);
    expect(s.rows.reduce((a, x) => a + x.principal, 0)).toBe(p);
    expect(s.totalPayment).toBe(p + s.totalInterest);
    expect(s.rows.at(-1)!.balance).toBe(0);
    // 最終回以外は同じ返済額、最終回は端数の精算で少しだけ違う
    const pay = equalPayment(p, pct(r), n);
    for (const row of s.rows.slice(0, -1)) expect(row.payment).toBe(pay);
    expect(Math.abs(s.lastPayment - pay)).toBeLessThanOrEqual(n);
    // 残高は単調に減る
    for (let i = 1; i < s.rows.length; i++) expect(s.rows[i].balance).toBeLessThan(s.rows[i - 1].balance);
  });
  it('利息は残高 × 月利の切り捨て', () => {
    const s = schedule(30_000_000, pct('1.5'), 420, 'equal-payment');
    expect(s.rows[0].interest).toBe(37_500);
    expect(s.rows[0].principal).toBe(91_855 - 37_500);
  });
});

describe('ローン: 元金均等', () => {
  it('元金は毎月同じ、最終回で端数を精算、合計一致', () => {
    const s = schedule(10_000_000, pct('2'), 120, 'equal-principal');
    expect(s.months).toBe(120);
    expect(s.rows[0].principal).toBe(83_333);
    expect(s.rows[0].interest).toBe(16_666);
    expect(s.totalPrincipal).toBe(10_000_000);
    expect(s.rows.at(-1)!.balance).toBe(0);
    expect(s.rows.at(-1)!.principal).toBe(10_000_000 - 83_333 * 119);
  });
  it('同じ条件なら元金均等のほうが利息は少ない', () => {
    const a = schedule(30_000_000, pct('1.5'), 420, 'equal-payment');
    const b = schedule(30_000_000, pct('1.5'), 420, 'equal-principal');
    expect(b.totalInterest).toBeLessThan(a.totalInterest);
    expect(b.firstPayment).toBeGreaterThan(a.firstPayment);
  });
});

describe('繰上げ返済', () => {
  const P = 30_000_000;
  const r = pct('1.5');
  const base = schedule(P, r, 420, 'equal-payment');
  it('期間短縮型: 回数と利息が減る・合計は一致', () => {
    const s = schedule(P, r, 420, 'equal-payment', [{ month: 60, amount: 3_000_000, type: 'shorten' }]);
    expect(s.months).toBeLessThan(420);
    expect(s.totalInterest).toBeLessThan(base.totalInterest);
    expect(s.totalPrincipal).toBe(P);
    expect(s.rows[60].payment).toBe(base.rows[60].payment); // 返済額は同じ
    expect(s.rows[59].prepay).toBe(3_000_000);
    expect(s.rows.at(-1)!.balance).toBe(0);
  });
  it('返済額軽減型: 回数は同じで毎月の返済額が減る', () => {
    const s = schedule(P, r, 420, 'equal-payment', [{ month: 60, amount: 3_000_000, type: 'reduce' }]);
    expect(s.months).toBe(420);
    expect(s.rows[60].payment).toBeLessThan(base.rows[60].payment);
    expect(s.totalPrincipal).toBe(P);
    expect(s.totalInterest).toBeLessThan(base.totalInterest);
  });
  it('期間短縮型のほうが利息の減り方が大きい', () => {
    const a = schedule(P, r, 420, 'equal-payment', [{ month: 60, amount: 3_000_000, type: 'shorten' }]);
    const b = schedule(P, r, 420, 'equal-payment', [{ month: 60, amount: 3_000_000, type: 'reduce' }]);
    expect(a.totalInterest).toBeLessThan(b.totalInterest);
  });
  it('元金均等でも合計一致', () => {
    for (const type of ['shorten', 'reduce'] as const) {
      const s = schedule(10_000_000, pct('2'), 120, 'equal-principal', [{ month: 12, amount: 1_234_567, type }]);
      expect(s.totalPrincipal).toBe(10_000_000);
      expect(s.rows.at(-1)!.balance).toBe(0);
    }
  });
  it('残高を超える繰上げは残高まで', () => {
    const s = schedule(1_000_000, pct('1'), 12, 'equal-payment', [{ month: 2, amount: 99_999_999, type: 'shorten' }]);
    expect(s.months).toBe(2);
    expect(s.totalPrincipal).toBe(1_000_000);
  });
});

describe('借入可能額の逆算', () => {
  it.each([
    [91_855, '1.5', 420],
    [100_000, '0.5', 420],
    [50_000, '3', 120],
    [30_000, '0', 100],
  ])('毎月 %s 円・%s%%・%s 回', (pay, r, n) => {
    const p = maxPrincipal(pay, pct(r), n);
    expect(equalPayment(p, pct(r), n)).toBeLessThanOrEqual(pay);
    // 計算上の返済額は p+1 で予算を超える → 1 円単位の切り捨て後でも p+n+1 なら必ず超える
    expect(equalPayment(p + n + 1, pct(r), n)).toBeGreaterThan(pay);
    expect(p).toBeGreaterThan(0);
  });
});

describe('返済表の CSV・年ごとの集計', () => {
  const s = schedule(1_000_000, pct('2'), 24, 'equal-payment');
  it('BOM・見出し・行数', () => {
    const csv = scheduleCsv(s.rows);
    expect(csv.startsWith('﻿回,年,月,返済額,元金,利息,繰上げ返済,残高\r\n')).toBe(true);
    expect(csv.trim().split('\r\n')).toHaveLength(25);
    expect(csv.split('\r\n')[1]).toBe(`1,1,1,${s.rows[0].payment},${s.rows[0].principal},${s.rows[0].interest},0,${s.rows[0].balance}`);
  });
  it('年ごとの合計は月ごとの合計と一致', () => {
    const y = yearly(s.rows);
    expect(y).toHaveLength(2);
    expect(y.reduce((a, x) => a + x.principal, 0)).toBe(1_000_000);
    expect(y.reduce((a, x) => a + x.interest, 0)).toBe(s.totalInterest);
    expect(y[1].balance).toBe(0);
  });
});

describe('積立・複利', () => {
  it('金利 0%: 積立額の合計そのまま', () => {
    const r = simulate({ initial: 0, monthly: 10_000, annualPct: rat(0n), years: 10 });
    expect(r.balance).toBe(1_200_000);
    expect(r.contributed).toBe(1_200_000);
    expect(r.rows).toHaveLength(10);
  });
  it('年 12%（月 1%）・一括 100 万円・1 か月 → 101 万円ちょうど', () => {
    const r = simulate({ initial: 1_000_000, monthly: 0, annualPct: rat(12n), years: 1 / 12 });
    expect(r.balance).toBe(1_010_000);
  });
  it('一括 100 万円・年 12%・1 年 → 月複利で 1,126,825 円', () => {
    // 1.01^12 = 1.12682503...
    const r = simulate({ initial: 1_000_000, monthly: 0, annualPct: rat(12n), years: 1 });
    expect(r.balance).toBe(1_126_825);
  });
  it('毎月 3 万円・年 3%・20 年', () => {
    const r = simulate({ initial: 0, monthly: 30_000, annualPct: rat(3n), years: 20 });
    expect(r.contributed).toBe(7_200_000);
    expect(r.balance).toBeGreaterThan(9_800_000);
    expect(r.balance).toBeLessThan(9_900_000);
    expect(r.gain).toBe(r.balance - r.contributed);
  });
  it('課税口座は運用益に 20.315%', () => {
    const r = simulate({ initial: 0, monthly: 30_000, annualPct: rat(5n), years: 20, taxable: true });
    expect(r.tax).toBe(Math.floor((r.gain * 20315) / 100000));
    expect(r.afterTax).toBe(r.balance - r.tax);
  });
  it('インフレで割り引く', () => {
    expect(deflate(1_000_000, rat(2n), 1)).toBe(980_392);
    expect(deflate(1_000_000, rat(0n), 30)).toBe(1_000_000);
    const r = simulate({ initial: 0, monthly: 10_000, annualPct: rat(0n), years: 10, inflationPct: rat(2n) });
    expect(r.real).toBe(deflate(1_200_000, rat(2n), 10));
  });
  it('目標額からの逆算（必要な毎月の積立額）', () => {
    const inp = { initial: 0, annualPct: rat(3n), years: 20 };
    const m = requiredMonthly(10_000_000, inp)!;
    expect(simulate({ ...inp, monthly: m }).balance).toBeGreaterThanOrEqual(10_000_000);
    expect(simulate({ ...inp, monthly: m - 1 }).balance).toBeLessThan(10_000_000);
    expect(requiredMonthly(1_200_000, { initial: 0, annualPct: rat(0n), years: 10 })).toBe(10_000);
    expect(requiredMonthly(100, { initial: 1000, annualPct: rat(0n), years: 1 })).toBe(0);
  });
  it('目標額に届くまでの月数', () => {
    expect(monthsToTarget(120_000, { initial: 0, monthly: 10_000, annualPct: rat(0n) })).toBe(12);
    expect(monthsToTarget(1e12, { initial: 0, monthly: 1, annualPct: rat(0n) })).toBeNull();
  });
  it('毎年の増額', () => {
    const r = simulate({ initial: 0, monthly: 10_000, annualPct: rat(0n), years: 2, stepUp: 5_000 });
    expect(r.contributed).toBe(120_000 + 180_000);
  });
});
