import { describe, expect, it } from 'vitest';
import {
  calcIncomeTax,
  donationEffect,
  estimateSocial,
  furusatoLimit,
  furusatoRatePct,
  housingCreditOf,
  housingEffect,
  housingRule,
  housingYears,
  insuranceDeduction,
  iryouhi,
  medicalDeduction,
  nenmatsu,
  selfMedDeduction,
  taxOf,
  withReconstruction,
  type TaxInput,
} from '../src/lib/koujo.ts';
import { payroll } from '../src/lib/payroll.ts';
import { HOUSING_YEARS } from '../src/config/rates.ts';

/** 総務省の目安表と同じ前提（給与収入のみ・社会保険料は収入の 15%） */
const soumu = (man: number, f: Partial<TaxInput> = {}): TaxInput => ({ salary: man * 10_000, social: (man * 10_000 * 15) / 100, spouse: false, dg: 0, ds: 0, de: 0, ...f });
const meyasu = (inp: TaxInput) => Math.floor(furusatoLimit(taxOf(inp)).limit / 1000) * 1000;

describe('税金の土台（手取り計算と同じ前提）', () => {
  it('追加の控除がなければ、所得税・住民税は手取り計算と一致する', () => {
    for (const annual of [1_500_000, 3_000_000, 5_000_000, 8_000_000, 12_000_000]) {
      for (const fam of [{ sp: false, dg: 0, ds: 0, de: 0 }, { sp: true, dg: 1, ds: 1, de: 0 }, { sp: false, dg: 0, ds: 0, de: 1 }]) {
        const pr = payroll({ monthly: Math.floor(annual / 12), bonusEach: 0, bonusTimes: 0, annual, age: 'u40', spouse: fam.sp, depGeneral: fam.dg, depSpecific: fam.ds, depElderly: fam.de });
        const t = taxOf({ salary: annual, social: pr.year.social, spouse: fam.sp, dg: fam.dg, ds: fam.ds, de: fam.de });
        expect(t.incomeTax, `${annual}`).toBe(pr.year.incomeTax);
        expect(t.resident, `${annual}`).toBe(pr.year.resident);
        expect(t.taxable).toBe(pr.taxable);
      }
    }
    expect(estimateSocial(5_000_000)).toBe(payroll({ monthly: 416_666, bonusEach: 0, bonusTimes: 0, annual: 5_000_000, age: 'u40', spouse: false, depGeneral: 0, depSpecific: 0, depElderly: 0 }).year.social);
    expect(estimateSocial(0)).toBe(0);
  });

  it('所得税: 速算表と復興特別所得税（100 円未満切り捨て）', () => {
    expect(calcIncomeTax(1_770_000)).toEqual({ tax: 88_500, pct: 5 });
    expect(calcIncomeTax(1_949_999)).toEqual({ tax: 97_450, pct: 5 }); // 1,000 円未満切り捨てで 1,949,000
    expect(calcIncomeTax(1_950_000).pct).toBe(10);
    expect(withReconstruction(88_500)).toBe(90_300); // 90,358.5 → 90,300
    expect(withReconstruction(0)).toBe(0);
  });
});

describe('ふるさと納税の控除上限', () => {
  it('年収 500 万円・独身: 手計算どおり（所得割 235,500 円・税率 10%・上限 61,029 円）', () => {
    const t = taxOf(soumu(500));
    expect(t.residentTaxable).toBe(2_380_000);
    expect(t.residentIncome).toBe(235_500); // 238,000 − 調整控除 2,500
    const f = furusatoLimit(t);
    expect(f.ratePct).toBe(10);
    expect(f.specialPct).toBe('79.79');
    expect(f.specialCap).toBe(47_100);
    expect(f.limit).toBe(61_029); // 235,500 × 20% ÷ 79.79% + 2,000
  });

  it('総務省の目安表（社会保険料 15%）と 1,000 円単位で一致する', () => {
    expect(meyasu(soumu(300))).toBe(28_000);
    expect(meyasu(soumu(400))).toBe(42_000);
    expect(meyasu(soumu(500))).toBe(61_000);
    expect(meyasu(soumu(600))).toBe(77_000);
    expect(meyasu(soumu(700))).toBe(108_000);
    expect(meyasu(soumu(300, { spouse: true }))).toBe(19_000);
    expect(meyasu(soumu(500, { spouse: true, dg: 1 }))).toBe(40_000); // 夫婦＋高校生
    expect(meyasu(soumu(500, { ds: 1 }))).toBe(44_000); // 共働き＋大学生
    expect(meyasu(soumu(500, { spouse: true, ds: 1 }))).toBe(36_000); // 夫婦＋大学生
  });

  it('家族・控除が増えるほど上限は下がる', () => {
    const base = meyasu(soumu(600));
    expect(meyasu(soumu(600, { spouse: true }))).toBeLessThan(base);
    expect(meyasu(soumu(600, { ds: 1 }))).toBeLessThan(meyasu(soumu(600, { dg: 1 }))); // 特定扶養の方が控除が大きい
    expect(meyasu(soumu(600, { extraIncome: 276_000, extraResident: 276_000 }))).toBeLessThan(base); // iDeCo
  });

  it('税率の判定の境界（住民税の課税所得 − 人的控除差）', () => {
    const fake = (residentTaxable: number, personalDiff: number) => ({ ...taxOf(soumu(500)), residentTaxable, personalDiff });
    expect(furusatoRatePct(fake(1_999_000, 50_000))).toBe(5); // 1,949,000
    expect(furusatoRatePct(fake(2_000_000, 50_000))).toBe(10); // 1,950,000
    expect(furusatoRatePct(fake(3_349_000, 50_000))).toBe(10);
    expect(furusatoRatePct(fake(3_350_000, 50_000))).toBe(20);
    expect(furusatoRatePct(fake(30_000, 50_000))).toBe(0); // 0 未満 → 特例分 90%
    expect(furusatoLimit(fake(30_000, 50_000)).specialPct).toBe('90');
  });

  it('住民税がかからない収入では上限 0', () => {
    expect(furusatoLimit(taxOf(soumu(100))).limit).toBe(0);
    expect(furusatoLimit(taxOf(soumu(0))).limit).toBe(0);
  });

  it('ワンストップ特例: 上限ちょうどなら自己負担はほぼ 2,000 円、超えた分はそのまま負担', () => {
    for (const man of [300, 500, 800, 1500]) {
      const inp = soumu(man, { spouse: man > 500 });
      const lim = furusatoLimit(taxOf(inp)).limit;
      const e = donationEffect(inp, lim, 'onestop');
      expect(e.incomeCut).toBe(0);
      expect(e.burden, `${man}`).toBeGreaterThanOrEqual(2_000);
      expect(e.burden, `${man}`).toBeLessThanOrEqual(2_010);
      const over = donationEffect(inp, lim + 50_000, 'onestop');
      expect(over.burden - e.burden).toBeGreaterThan(40_000);
    }
    expect(donationEffect(soumu(500), 0, 'onestop').burden).toBe(0);
    expect(donationEffect(soumu(500), 1_500, 'onestop').burden).toBe(1_500);
  });

  it('確定申告: 所得税の還付と住民税の減額に分かれ、合計で寄附額 − 自己負担', () => {
    const inp = soumu(700);
    const e = donationEffect(inp, 100_000, 'shinkoku');
    expect(e.incomeCut).toBeGreaterThan(0);
    expect(e.oneStop).toBe(0);
    expect(e.incomeCut + e.residentCut + e.burden).toBe(100_000);
    expect(e.burden).toBeLessThan(3_000);
  });

  it('住宅ローン控除で所得税が 0 のとき、確定申告では所得税の分が戻らず自己負担が増える（ワンストップなら 2,000 円）', () => {
    const inp = soumu(500);
    const lim = furusatoLimit(taxOf(inp)).limit;
    const withHousing = { ...inp, housingCredit: 300_000 };
    // 所得割の式は住宅ローン控除の前なので上限の式は変わらない
    expect(furusatoLimit(taxOf(withHousing)).limit).toBe(lim);
    expect(donationEffect(withHousing, lim, 'onestop').burden).toBeLessThanOrEqual(2_010);
    const sk = donationEffect(withHousing, lim, 'shinkoku');
    expect(sk.incomeCut).toBe(0);
    expect(sk.burden).toBeGreaterThan(5_000);
  });
});

describe('生命保険料・地震保険料控除', () => {
  const d = (general: number, f: Partial<Parameters<typeof insuranceDeduction>[0]> = {}) => insuranceDeduction({ general, care: 0, pension: 0, quake: 0, under23: false, ...f });
  it('所得税（新契約）: 段階の境目と 1 円未満切り上げ', () => {
    expect(d(20_000).income.general).toBe(20_000);
    expect(d(40_000).income.general).toBe(30_000);
    expect(d(80_000).income.general).toBe(40_000);
    expect(d(200_000).income.general).toBe(40_000);
    expect(d(50_001).income.general).toBe(32_501); // 12,500.25 → 12,501
    expect(d(20_001).income.general).toBe(20_001); // 10,000.5 → 10,001 + 10,000
  });
  it('令和 8 年分の子育て特例（23 歳未満の扶養親族）: 一般は上限 6 万円、合計 12 万円は変わらない', () => {
    expect(d(30_000, { under23: true }).income.general).toBe(30_000);
    expect(d(60_000, { under23: true }).income.general).toBe(45_000);
    expect(d(120_000, { under23: true }).income.general).toBe(60_000);
    expect(d(300_000, { under23: true }).income.general).toBe(60_000);
    expect(d(300_000, { under23: true, care: 100_000, pension: 100_000 }).lifeIncome).toBe(120_000);
    expect(d(300_000, { under23: true }).resident.general).toBe(28_000); // 住民税は特例なし
  });
  it('住民税と地震保険料', () => {
    expect(d(12_000).resident.general).toBe(12_000);
    expect(d(32_000).resident.general).toBe(22_000);
    expect(d(56_000).resident.general).toBe(28_000);
    expect(d(100_000, { care: 100_000, pension: 100_000 }).lifeResident).toBe(70_000);
    expect(d(0, { quake: 60_000 })).toMatchObject({ quakeIncome: 50_000, quakeResident: 25_000 });
    expect(d(0, { quake: 30_000 })).toMatchObject({ quakeIncome: 30_000, quakeResident: 15_000 });
  });
});

describe('年末調整', () => {
  const base = { ...soumu(500), withheld: 120_000, ins: { general: 0, care: 0, pension: 0, quake: 0, under23: false }, ideco: 0 };
  it('年収 500 万円・独身: 年税額 90,300 円 → 29,700 円戻る', () => {
    const r = nenmatsu(base);
    expect(r.tax.taxable).toBe(1_770_000); // 3,560,000 − 750,000 − 1,040,000
    expect(r.annualTax).toBe(90_300);
    expect(r.diff).toBe(29_700);
  });
  it('iDeCo・保険料の分だけ年税額が下がる（翌年度の住民税も）', () => {
    const r = nenmatsu({ ...base, ideco: 276_000, ins: { general: 100_000, care: 0, pension: 0, quake: 20_000, under23: false } });
    expect(r.tax.taxable).toBe(1_434_000); // 1,770,000 − 276,000 − 40,000 − 20,000
    expect(r.annualTax).toBe(withReconstruction(71_700));
    expect(r.savedIncome).toBe(90_300 - r.annualTax);
    expect(r.savedResident).toBe(31_400); // (276,000 + 28,000 + 10,000) × 10%
  });
  it('源泉徴収が少なければ追加で納める（マイナス）', () => {
    expect(nenmatsu({ ...base, withheld: 50_000 }).diff).toBe(-40_300);
  });
  it('住宅ローン控除: 所得税から引ききれない分は住民税へ（課税所得の 5%・9.75 万円まで）', () => {
    const r = nenmatsu({ ...base, housingCredit: 200_000 });
    expect(r.annualTax).toBe(0);
    expect(r.tax.housingUsed).toBe(88_500);
    expect(r.tax.housingLeft).toBe(111_500);
    expect(r.tax.housingResident).toBe(88_500); // 1,770,000 × 5%
    expect(r.diff).toBe(120_000);
  });
  it('年収 2,000 万円超は年末調整の対象外', () => {
    expect(nenmatsu({ ...base, salary: 20_000_001 }).overLimit).toBe(true);
    expect(nenmatsu(base).overLimit).toBe(false);
  });
});

describe('医療費控除', () => {
  it('足切りは 10 万円か総所得金額等の 5% の少ない方、上限 200 万円', () => {
    expect(medicalDeduction(150_000, 0, 3_560_000)).toEqual({ floor: 100_000, net: 150_000, deduction: 50_000 });
    expect(medicalDeduction(150_000, 0, 2_000_000).floor).toBe(100_000);
    expect(medicalDeduction(150_000, 0, 1_999_999).floor).toBe(99_999);
    expect(medicalDeduction(150_000, 0, 1_500_000)).toMatchObject({ floor: 75_000, deduction: 75_000 });
    expect(medicalDeduction(150_000, 60_000, 3_560_000).deduction).toBe(0);
    expect(medicalDeduction(5_000_000, 0, 3_560_000).deduction).toBe(2_000_000);
  });
  it('セルフメディケーション税制: 1.2 万円超、上限 8.8 万円', () => {
    expect(selfMedDeduction(12_000)).toBe(0);
    expect(selfMedDeduction(50_000)).toBe(38_000);
    expect(selfMedDeduction(100_000)).toBe(88_000);
    expect(selfMedDeduction(200_000)).toBe(88_000);
  });
  it('還付額は控除前後の税額の差（年収 500 万円・医療費 15 万円 → 所得税 2,500 円・住民税 5,000 円）', () => {
    const r = iryouhi({ ...soumu(500), paid: 150_000, covered: 0, otc: 0 });
    expect(r.normal).toEqual({ deduction: 50_000, incomeCut: 2_500, residentCut: 5_000 });
    expect(r.best).toBe('normal');
    expect(r.toStart).toBe(0);
  });
  it('医療費が少なく市販薬が多いなら、セルフメディケーション税制が有利', () => {
    const r = iryouhi({ ...soumu(500), paid: 80_000, covered: 0, otc: 60_000 });
    expect(r.normal.deduction).toBe(0);
    expect(r.toStart).toBe(20_001);
    expect(r.self).toBe(48_000);
    expect(r.best).toBe('self');
    expect(iryouhi({ ...soumu(500), paid: 0, covered: 0, otc: 0 }).best).toBe('none');
  });
});

describe('住宅ローン控除', () => {
  it('入居年ごとの借入限度額と期間（年度で切り替わる）', () => {
    expect(HOUSING_YEARS).toEqual([2022, 2023, 2024, 2025, 2026]);
    expect(housingRule(2023, 'new', 'other', false)).toMatchObject({ limit: 30_000_000, years: 13 });
    expect(housingRule(2024, 'new', 'other', false)!.limit).toBe(0);
    expect(housingRule(2023, 'new', 'shoene', false)!.limit).toBe(40_000_000);
    expect(housingRule(2025, 'new', 'shoene', false)!.limit).toBe(30_000_000);
    expect(housingRule(2026, 'new', 'shoene', false)!.limit).toBe(20_000_000);
    expect(housingRule(2025, 'new', 'nintei', true)).toMatchObject({ limit: 50_000_000, kosodateApplied: true });
    expect(housingRule(2023, 'new', 'nintei', true)).toMatchObject({ limit: 50_000_000, kosodateApplied: false });
    expect(housingRule(2026, 'new', 'zeh', true)!.limit).toBe(45_000_000);
    expect(housingRule(2026, 'new', 'shoene', true)!.limit).toBe(30_000_000);
    expect(housingRule(2025, 'used', 'zeh', false)).toMatchObject({ limit: 30_000_000, years: 10 });
    expect(housingRule(2026, 'used', 'zeh', false)).toMatchObject({ limit: 35_000_000, years: 13 });
    expect(housingRule(2026, 'used', 'zeh', true)!.limit).toBe(45_000_000);
    expect(housingRule(2026, 'used', 'other', false)).toMatchObject({ limit: 20_000_000, years: 10 });
    expect(housingRule(2021, 'new', 'zeh', false)).toBeNull();
    expect(housingRule(2027, 'new', 'zeh', false)).toBeNull();
  });
  it('控除額 ＝ min(年末残高, 限度額) × 0.7%（100 円未満切り捨て）', () => {
    expect(housingCreditOf(30_000_000, 35_000_000)).toBe(210_000);
    expect(housingCreditOf(40_000_000, 35_000_000)).toBe(245_000);
    expect(housingCreditOf(12_345_678, 35_000_000)).toBe(86_400); // 86,419.7…
    expect(housingCreditOf(30_000_000, 0)).toBe(0);
  });
  it('所得税から引き、残りは住民税（上限 97,500 円）。使い切れない分も出す', () => {
    const e = housingEffect(soumu(500), 210_000);
    expect(e.incomeCut).toBe(90_300);
    expect(e.residentCut).toBe(88_500);
    expect(e.unused).toBe(210_000 - 88_500 - 88_500);
    const rich = housingEffect(soumu(1000), 245_000);
    expect(rich.incomeCut).toBe(withReconstruction(rich.before.calcTax) - withReconstruction(rich.before.calcTax - 245_000));
    expect(rich.residentCut).toBe(0);
    const capped = housingEffect(soumu(600, { spouse: true, ds: 2 }), 350_000);
    expect(capped.after.housingResident).toBeLessThanOrEqual(97_500);
  });
  it('借入条件から年ごとの残高と控除額（金利 0% で手計算）', () => {
    const y = housingYears(soumu(800), { principal: 35_000_000, ratePct: '0', years: 35, moveMonth: 12, limit: 45_000_000, term: 13, startYear: 2026 });
    expect(y.rows).toHaveLength(13);
    expect(y.rows[0]).toMatchObject({ year: 2026, balance: 35_000_000, credit: 245_000 });
    expect(y.rows[1].balance).toBe(35_000_000 - 83_333 * 12);
    expect(y.rows[12].year).toBe(2038);
    expect(y.totalCredit).toBe(y.rows.reduce((a, r) => a + r.credit, 0));
    const y2 = housingYears(soumu(800), { principal: 35_000_000, ratePct: '0.8', years: 35, moveMonth: 3, limit: 45_000_000, term: 13, startYear: 2026 });
    expect(y2.rows[0].balance).toBeLessThan(35_000_000);
    for (let i = 1; i < y2.rows.length; i++) expect(y2.rows[i].balance).toBeLessThan(y2.rows[i - 1].balance);
  });
});
