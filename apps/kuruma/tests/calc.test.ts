import { describe, expect, it } from 'vitest';
import { breakEvenYears, carTotal, commute, gasCost, perKm, toNum, warikan, type CarSpec } from '../src/core/calc.ts';
import { carLoan, monthlyOf, pmt } from '../src/core/loan.ts';
import { fiscalYear, ijiTotal, isJuka, juryoZei, tsukiwari, yearlyTax, zeiClass } from '../src/core/tax.ts';

describe('ガソリン代', () => {
  it('距離 ÷ 燃費 × 単価（円未満四捨五入）・往復・高速代', () => {
    // 100km ÷ 15km/L × 165円 = 1,100円
    expect(gasCost({ km: 100, nenpi: 15, price: 165, roundTrip: false, toll: 0, parking: 0 })!.fuelCost).toBe(1100);
    const r = gasCost({ km: 100, nenpi: 15, price: 165, roundTrip: true, toll: 3000, parking: 500 })!;
    expect(r.distance).toBe(200);
    expect(r.fuelCost).toBe(2200);
    expect(r.total).toBe(5700);
    // 端数: 50km ÷ 14 × 168 = 600 ちょうど / 33km ÷ 14 × 168 = 396 / 10km ÷ 13 × 170 = 130.769… → 131
    expect(gasCost({ km: 33, nenpi: 14, price: 168, roundTrip: false, toll: 0, parking: 0 })!.fuelCost).toBe(396);
    expect(gasCost({ km: 10, nenpi: 13, price: 170, roundTrip: false, toll: 0, parking: 0 })!.fuelCost).toBe(131);
    // 0.5 ちょうどは切り上げ: 1km ÷ 10 × 5 = 0.5 → 1
    expect(gasCost({ km: 1, nenpi: 10, price: 5, roundTrip: false, toll: 0, parking: 0 })!.fuelCost).toBe(1);
    expect(r.fuel).toBe(13.33);
  });
  it('入力が足りなければ null', () => {
    expect(gasCost({ km: 0, nenpi: 15, price: 165, roundTrip: false, toll: 0, parking: 0 })).toBeNull();
    expect(gasCost({ km: 10, nenpi: 0, price: 165, roundTrip: false, toll: 0, parking: 0 })).toBeNull();
  });
  it('1 km あたり（小数 2 桁）と通勤', () => {
    expect(perKm(165, 15)).toBe(11);
    expect(perKm(170, 13)).toBe(13.08);
    const c = commute(10, 20, 165, 15)!;
    expect(c.monthKm).toBe(400);
    expect(c.month).toBe(4400);
    expect(c.year).toBe(52800);
  });
  it('EV の電気代も同じ式（km ÷ 電費 × 円/kWh）', () => {
    expect(gasCost({ km: 130, nenpi: 6.5, price: 31, roundTrip: false, toll: 0, parking: 0 })!.fuelCost).toBe(620);
  });
  it('全角・カンマを数に', () => {
    expect(toNum('１，２３４')).toBe(1234);
    expect(toNum('15.55')).toBe(15.55);
    expect(toNum('-3')).toBe(0);
  });
});

describe('割り勘の端数', () => {
  it('割り切れるとき', () => {
    expect(warikan(6000, 3)).toEqual({ payers: 3, each: 2000, driver: 2000, remainder: 0, exact: 2000 });
  });
  it('1 円単位: 端数は運転した人が持つ', () => {
    const r = warikan(10000, 3)!;
    expect(r.each).toBe(3333);
    expect(r.remainder).toBe(1);
    expect(r.driver).toBe(3334);
    expect(r.each * 2 + r.driver).toBe(10000);
  });
  it('100 円単位・10 円単位', () => {
    const r = warikan(10000, 3, 100)!;
    expect(r.each).toBe(3300);
    expect(r.driver).toBe(3400);
    const t = warikan(5555, 4, 10)!;
    expect(t.each).toBe(1380);
    expect(t.remainder).toBe(35);
    expect(t.each * 3 + t.driver).toBe(5555);
  });
  it('運転した人は払わない: 同乗者で割る', () => {
    const r = warikan(10000, 4, 1, false)!;
    expect(r.payers).toBe(3);
    expect(r.each).toBe(3333);
    expect(r.driver).toBe(0);
    expect(r.remainder).toBe(1);
    // 運転した 1 人だけで払わないなら割れない
    expect(warikan(1000, 1, 1, false)).toBeNull();
  });
  it('1 人なら全額', () => {
    expect(warikan(1234, 1)!.driver).toBe(1234);
  });
});

describe('自動車税（種別割）の区分と境界', () => {
  it('排気量の境界はその区分に入る', () => {
    expect(zeiClass(1000)!.id).toBe('c10');
    expect(zeiClass(1001)!.id).toBe('c15');
    expect(zeiClass(1500)!.id).toBe('c15');
    expect(zeiClass(1501)!.id).toBe('c20');
    expect(zeiClass(1998)!.id).toBe('c20');
    expect(zeiClass(2000)!.id).toBe('c20');
    expect(zeiClass(2001)!.id).toBe('c25');
    expect(zeiClass(6000)!.id).toBe('c60');
    expect(zeiClass(6001)!.id).toBe('cmax');
    expect(zeiClass(0)).toBeNull();
  });
  it('初回登録 2019 年 9 月と 10 月の境界', () => {
    const t = (firstReg: string, cc = 1500) => yearlyTax({ kind: 'futsu', cc, power: 'gasoline', firstReg, fy: 2026 })!;
    expect(t('2019-10').amount).toBe(30500);
    expect(t('2019-10').column).toBe('new');
    expect(t('2019-09').amount).toBe(34500);
    expect(t('2019-09').column).toBe('old');
    expect(t('2024-04', 1998).amount).toBe(36000);
    expect(t('2018-04', 1998).amount).toBe(39500);
    expect(t('2024-04', 660).amount).toBe(25000);
    expect(t('2024-04', 3500).amount).toBe(57000);
    expect(t('2024-04', 7000).amount).toBe(110000);
  });
  it('13 年超の重課（年度の判定）・ディーゼルは 11 年・ハイブリッドと EV は対象外', () => {
    // 2026 年度に重課 ⇔ 2013 年 3 月以前に初回登録
    expect(isJuka('gasoline', '2013-03', 2026)).toBe(true);
    expect(isJuka('gasoline', '2013-04', 2026)).toBe(false);
    expect(isJuka('diesel', '2015-03', 2026)).toBe(true);
    expect(isJuka('diesel', '2015-04', 2026)).toBe(false);
    expect(isJuka('hybrid', '2005-01', 2026)).toBe(false);
    expect(isJuka('ev', '2005-01', 2026)).toBe(false);
    expect(yearlyTax({ kind: 'futsu', cc: 1800, power: 'gasoline', firstReg: '2013-03', fy: 2026 })!.amount).toBe(45400);
    expect(yearlyTax({ kind: 'futsu', cc: 1800, power: 'hybrid', firstReg: '2013-03', fy: 2026 })!.amount).toBe(39500);
  });
  it('EV は 1 リットル以下の区分', () => {
    expect(yearlyTax({ kind: 'futsu', cc: 0, power: 'ev', firstReg: '2023-05', fy: 2026 })!.amount).toBe(25000);
  });
  it('軽自動車税: 2015 年 3 月と 4 月の境界・13 年超・貨物', () => {
    const k = (firstReg: string, kind: 'kei' | 'keiKamotsu' = 'kei') => yearlyTax({ kind, cc: 660, power: 'gasoline', firstReg, fy: 2026 })!.amount;
    expect(k('2015-04')).toBe(10800);
    expect(k('2015-03')).toBe(7200);
    expect(k('2013-03')).toBe(12900);
    expect(k('2020-01', 'keiKamotsu')).toBe(5000);
  });
  it('年度・月割（100 円未満切り捨て）', () => {
    expect(fiscalYear('2026-12-01')).toBe(2026);
    expect(fiscalYear('2027-03-31')).toBe(2026);
    expect(fiscalYear('2027-04-01')).toBe(2027);
    expect(tsukiwari(36000, 6, 'futsu')).toEqual({ months: 9, amount: 27000 });
    expect(tsukiwari(30500, 4, 'futsu')).toEqual({ months: 11, amount: 27900 });
    expect(tsukiwari(30500, 2, 'futsu')).toEqual({ months: 1, amount: 2500 });
    expect(tsukiwari(30500, 3, 'futsu')).toEqual({ months: 0, amount: 0 });
    expect(tsukiwari(10800, 6, 'kei')).toBeNull();
  });
  it('登録年月がないときは null', () => {
    expect(yearlyTax({ kind: 'futsu', cc: 1500, power: 'gasoline', firstReg: '', fy: 2026 })).toBeNull();
  });
});

describe('重量税・維持費の合計', () => {
  it('0.5 トンごと（境界は切り上げ）・軽は定額', () => {
    expect(juryoZei('futsu', 1.0, 'n')).toBe(16400);
    expect(juryoZei('futsu', 1.01, 'n')).toBe(24600);
    expect(juryoZei('futsu', 1.5, 'n')).toBe(24600);
    expect(juryoZei('futsu', 1.5, 'y13')).toBe(34200);
    expect(juryoZei('futsu', 1.5, 'y18')).toBe(37800);
    expect(juryoZei('futsu', 1.5, 'eco')).toBe(15000);
    expect(juryoZei('kei', 0, 'n')).toBe(6600);
    expect(juryoZei('kei', 0, 'y13')).toBe(8200);
  });
  it('年・月・1 km あたり（2 年ごとの費用は半分）', () => {
    const r = ijiTotal({ kind: 'futsu', tax: 30500, juryo: 24600, jibaiseki: 17650, tesuryo: 1800, seibi: 50000, hoken: 70000, maint: 30000, parking: 10000, other: 2000, loan: 0, annualKm: 8000, nenpi: 16, unitPrice: 160 });
    expect(r.shaken).toBe(94050);
    expect(r.lines.find((l) => l.id === 'shaken')!.year).toBe(47025);
    expect(r.lines.find((l) => l.id === 'fuel')!.year).toBe(80000);
    // 30,500 + 47,025 + 70,000 + 80,000 + 120,000 + 30,000 + 24,000 = 401,525
    expect(r.year).toBe(401525);
    expect(r.month).toBe(33460);
    expect(r.perKm).toBe(50.2);
  });
});

describe('カーローン（元利均等）', () => {
  it('既知の値: 300 万円・年 3%・60 回 → 月々 53,906 円', () => {
    const r = carLoan({ price: 3_000_000, down: 0, ratePct: 3, months: 60, bonus: 0, balloon: 0 })!;
    expect(r.monthly).toBe(53906);
    // 総支払額は月々 × 60 の前後（最終回で端数を調整）
    expect(Math.abs(r.total - 53906 * 60)).toBeLessThan(100);
    expect(r.interest).toBe(r.total - 3_000_000);
  });
  it('既知の値: 200 万円・年 4.5%・84 回 → 月々 27,800 円前後（27,800）', () => {
    expect(monthlyOf(2_000_000, 4.5, 7)).toBe(27800);
  });
  it('金利 0%: 割り算で、最終回で端数を調整（総額は元金と同じ）', () => {
    const r = carLoan({ price: 1_000_000, down: 0, ratePct: 0, months: 12, bonus: 0, balloon: 0 })!;
    expect(r.monthly).toBe(83333);
    expect(r.last).toBe(83337);
    expect(r.total).toBe(1_000_000);
    expect(r.interest).toBe(0);
  });
  it('頭金・ボーナス加算で月々が下がり、総額は元金以上', () => {
    const base = carLoan({ price: 3_000_000, down: 500_000, ratePct: 3, months: 60, bonus: 0, balloon: 0 })!;
    const b = carLoan({ price: 3_000_000, down: 500_000, ratePct: 3, months: 60, bonus: 50_000, balloon: 0 })!;
    expect(base.principal).toBe(2_500_000);
    expect(b.bonusCount).toBe(10);
    expect(b.monthly).toBeLessThan(base.monthly);
    expect(b.total).toBeGreaterThan(2_500_000);
    // 金利 0% ならボーナスの元金は加算額 × 回数
    expect(carLoan({ price: 1_200_000, down: 0, ratePct: 0, months: 12, bonus: 100_000, balloon: 0 })!.bonusPrincipal).toBe(200_000);
  });
  it('据え置き（残価）: 月々が下がり、最終回に残価を払う', () => {
    const r = carLoan({ price: 3_000_000, down: 0, ratePct: 3, months: 60, bonus: 0, balloon: 1_000_000 })!;
    expect(r.monthly).toBe(pmt(3_000_000, 0.0025, 60, 1_000_000));
    expect(r.monthly).toBeLessThan(53906);
    expect(r.last).toBeGreaterThan(1_000_000);
    expect(r.last).toBeLessThan(1_000_000 + r.monthly + 100);
  });
  it('入力が正しくないときは null', () => {
    expect(carLoan({ price: 100, down: 200, ratePct: 3, months: 60, bonus: 0, balloon: 0 })).toBeNull();
    expect(carLoan({ price: 1_000_000, down: 0, ratePct: 3, months: 0, bonus: 0, balloon: 0 })).toBeNull();
    expect(carLoan({ price: 1_000_000, down: 0, ratePct: 3, months: 60, bonus: 0, balloon: 1_000_000 })).toBeNull();
  });
});

describe('車種の比較・元が取れる年数', () => {
  const a: CarSpec = { name: 'HV', price: 3_000_000, residual: 1_000_000, power: 'hybrid', nenpi: 25, unitPrice: 160, fixedYear: 150_000 };
  const b: CarSpec = { name: 'ガソリン', price: 2_600_000, residual: 800_000, power: 'gasoline', nenpi: 15, unitPrice: 160, fixedYear: 150_000 };
  it('総額 = 価格 − 残価 ＋ 年数 ×（燃料代＋固定費）', () => {
    const t = carTotal(a, 5, 10000);
    expect(t.fuelYear).toBe(64000);
    expect(t.total).toBe(3_000_000 - 1_000_000 + (64000 + 150000) * 5);
    expect(t.perMonth).toBe(Math.round(t.total / 60));
  });
  it('差額 40 万円を燃料代の差（年 42,667 円）で取り返す年数', () => {
    // B の燃料代 10000/15×160 = 106,667。差 42,667 → 400,000 / 42,667 = 9.4 年
    expect(breakEvenYears(a, b, 10000)).toBe(9.4);
    expect(breakEvenYears(b, a, 10000)).toBe(0);
    expect(breakEvenYears({ ...a, nenpi: 15 }, b, 10000)).toBeNull();
  });
});
