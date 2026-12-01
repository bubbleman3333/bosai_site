import { describe, expect, it } from 'vitest';
import { employmentIncome, incomeTax, payroll, pensionStandard, roundHalfDownYen, splitAnnual, standardMonthly, type PayrollInput } from '../src/lib/payroll.ts';
import { rat } from '../src/lib/num.ts';

const base: PayrollInput = { monthly: 300_000, bonusEach: 0, bonusTimes: 0, age: 'u40', spouse: false, depGeneral: 0, depSpecific: 0, depElderly: 0 };

describe('部品', () => {
  it('50 銭以下切り捨て・50 銭超切り上げ', () => {
    expect(roundHalfDownYen(rat(123450n, 100n))).toBe(1234);
    expect(roundHalfDownYen(rat(123451n, 100n))).toBe(1235);
    expect(roundHalfDownYen(rat(123449n, 100n))).toBe(1234);
    expect(roundHalfDownYen(rat(1234n))).toBe(1234);
  });
  it('標準報酬月額', () => {
    expect(standardMonthly(300_000)).toBe(300_000);
    expect(standardMonthly(62_999)).toBe(58_000);
    expect(standardMonthly(63_000)).toBe(68_000);
    expect(standardMonthly(289_999)).toBe(280_000);
    expect(standardMonthly(2_000_000)).toBe(1_390_000);
    expect(pensionStandard(2_000_000)).toBe(650_000);
    expect(pensionStandard(50_000)).toBe(88_000);
  });
  it('給与所得（令和 8 年分: 最低 74 万円）', () => {
    expect(employmentIncome(700_000)).toBe(0);
    expect(employmentIncome(1_000_000)).toBe(260_000);
    expect(employmentIncome(2_200_000)).toBe(1_460_000);
    expect(employmentIncome(3_600_000)).toBe(2_440_000);
    expect(employmentIncome(5_000_000)).toBe(3_560_000);
    expect(employmentIncome(10_000_000)).toBe(8_050_000);
    expect(employmentIncome(30_000_000)).toBe(28_050_000);
  });
  it('所得税（復興特別所得税込み・100 円未満切り捨て）', () => {
    expect(incomeTax(871_160).total).toBe(44_400);
    expect(incomeTax(0).total).toBe(0);
    expect(incomeTax(5_000_000).base).toBe(572_500);
  });
});

describe('手取り（概算）', () => {
  it('月給 30 万円・賞与なし・39 歳以下・扶養なし', () => {
    const r = payroll(base);
    expect(r.monthly).toMatchObject({ health: 14_775, care: 0, kodomo: 345, pension: 27_450, employment: 1_500, social: 44_070 });
    expect(r.year.social).toBe(528_840);
    expect(r.employmentIncome).toBe(2_440_000);
    expect(r.taxable).toBe(871_000);
    expect(r.year.incomeTax).toBe(44_400);
    expect(r.residentTaxable).toBe(1_481_000);
    expect(r.year.residentIncome).toBe(145_600);
    expect(r.year.resident).toBe(150_600);
    expect(r.year.takeHome).toBe(3_600_000 - 528_840 - 44_400 - 150_600);
  });
  it('40〜64 歳は介護保険料が加わる', () => {
    const r = payroll({ ...base, age: '40to64' });
    expect(r.monthly.care).toBe(2_430);
    expect(r.year.takeHome).toBeLessThan(payroll(base).year.takeHome);
  });
  it('70 歳以上は厚生年金がかからない', () => {
    expect(payroll({ ...base, age: 'o70' }).monthly.pension).toBe(0);
  });
  it('扶養があると税金が減る', () => {
    const a = payroll(base);
    const b = payroll({ ...base, spouse: true, depSpecific: 1 });
    expect(b.year.incomeTax).toBeLessThan(a.year.incomeTax);
    expect(b.year.resident).toBeLessThan(a.year.resident);
    expect(b.deductions.spouse).toBe(380_000);
    expect(b.deductions.dependents).toBe(630_000);
  });
  it('賞与: 厚生年金は 1 回 150 万円まで', () => {
    const r = payroll({ ...base, bonusEach: 2_000_000, bonusTimes: 1 });
    expect(r.bonus.pension).toBe(137_250);
    expect(r.bonus.health).toBe(98_500);
    expect(r.annual).toBe(5_600_000);
  });
  it('年収が低いと住民税・所得税は 0', () => {
    const r = payroll({ ...base, monthly: 80_000 });
    expect(r.year.incomeTax).toBe(0);
    expect(r.year.resident).toBe(0);
  });
  it('年収 1,000 万円の目安（手取り率は 7 割前後）', () => {
    const r = payroll({ ...base, monthly: 10_000_000 / 12 | 0 });
    const ratio = Number(r.ratio.n) / Number(r.ratio.d);
    expect(ratio).toBeGreaterThan(0.68);
    expect(ratio).toBeLessThan(0.76);
  });
  it('年収を直接指定すると端数も含めて課税する', () => {
    const s = splitAnnual(5_000_000, rat(0n), 0);
    const r = payroll({ ...base, monthly: s.monthly, annual: 5_000_000 });
    expect(r.annual).toBe(5_000_000);
    expect(r.year.takeHome).toBe(5_000_000 - r.year.social - r.year.incomeTax - r.year.resident);
  });
  it('健康保険料率を変えられる', () => {
    expect(payroll({ ...base, healthRate: '10' }).monthly.health).toBe(15_000);
  });
  it('年収を月給と賞与に分ける', () => {
    expect(splitAnnual(4_800_000, rat(4n), 2)).toEqual({ monthly: 300_000, bonusEach: 600_000 });
    expect(splitAnnual(4_800_000, rat(0n), 0)).toEqual({ monthly: 400_000, bonusEach: 0 });
    const s = splitAnnual(5_000_000, rat(9n, 2n), 2); // 4.5 か月
    expect(s.monthly * 12 + s.bonusEach * 2).toBeLessThanOrEqual(5_000_000);
  });
});
