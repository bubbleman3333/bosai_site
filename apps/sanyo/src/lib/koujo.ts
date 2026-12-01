/**
 * 年末の税金（ふるさと納税・年末調整・医療費控除・住宅ローン控除）の概算。前提値は config/rates.ts。
 * 給与所得控除・基礎控除・配偶者控除・扶養控除・住民税（標準税率・調整控除・非課税判定）は手取り計算（payroll.ts）と同じ。
 * 金額は整数円。率は整数の分子・分母（BigInt）で計算し、税法の端数処理（1,000 円・100 円未満切り捨てなど）をそのまま入れる。
 */
import {
  ADJUST_DIFF,
  BASIC_DEDUCTION,
  BASIC_DEDUCTION_RESIDENT,
  DEPENDENT_DEDUCTION,
  EMPLOYMENT_DEDUCTION_RESIDENT,
  FURUSATO,
  HOUSING_INCOME_LIMIT,
  HOUSING_RATE,
  HOUSING_RESIDENT,
  HOUSING_RULES,
  INCOME_TAX_TABLE,
  LIFE_INS_INCOME,
  LIFE_INS_INCOME_CHILD,
  LIFE_INS_INCOME_TOTAL,
  LIFE_INS_RESIDENT,
  LIFE_INS_RESIDENT_TOTAL,
  MEDICAL,
  QUAKE,
  RECONSTRUCTION_PERMIL,
  RESIDENT_EXEMPT,
  RESIDENT_PER_CAPITA,
  RESIDENT_RATE,
  SPOUSE_STEPS,
  type HousingKind,
} from '../config/rates.ts';
import { employmentIncome, lookup, payroll, type AgeBand } from './payroll.ts';
import { divRound, parseDecimal, rat, ratToString } from './num.ts';
import { schedule } from './loan.ts';

const floorTo = (v: number, unit: number) => Math.floor(Math.max(0, v) / unit) * unit;

export type Family = { spouse: boolean; dg: number; ds: number; de: number };

export type TaxInput = Family & {
  /** 給与の収入（年収・額面） */
  salary: number;
  /** 社会保険料（年額） */
  social: number;
  /** そのほかの所得控除（所得税）: 生命保険料・地震保険料・iDeCo・医療費・寄附金など */
  extraIncome?: number;
  /** そのほかの所得控除（住民税）。寄附金は住民税では所得控除ではないので入れない */
  extraResident?: number;
  /** 住宅ローン控除の額（年末残高 × 0.7%、100 円未満切り捨て済み） */
  housingCredit?: number;
};

export type TaxResult = {
  /** 給与所得（= 総所得金額等。給与だけの想定） */
  ei: number;
  deductions: { social: number; basic: number; spouse: number; dependents: number; extra: number; total: number };
  /** 課税所得（所得税、1,000 円未満切り捨て） */
  taxable: number;
  /** 算出所得税額（復興特別所得税を含まない） */
  calcTax: number;
  /** 所得税の限界税率（%） */
  marginalPct: number;
  /** 住宅ローン控除のうち所得税から引いた額・引ききれなかった額 */
  housingUsed: number;
  housingLeft: number;
  /** 年税額（復興特別所得税を含む、100 円未満切り捨て） */
  incomeTax: number;
  residentTaxable: number;
  /** 人的控除差調整額（調整控除の計算と、ふるさと納税の税率判定に使う） */
  personalDiff: number;
  /** 住民税所得割額（調整控除後、税額控除前） */
  residentIncome: number;
  /** 住民税から引く住宅ローン控除 */
  housingResident: number;
  /** 住民税所得割額（住宅ローン控除後） */
  residentAfter: number;
  residentCapita: number;
  /** 住民税（所得割＋均等割） */
  resident: number;
};

/** 算出所得税額（課税所得は 1,000 円未満切り捨て済み） */
export function calcIncomeTax(taxable: number): { tax: number; pct: number } {
  const t = floorTo(taxable, 1000);
  const [, pct, minus] = INCOME_TAX_TABLE.find(([upper]) => t <= upper)!;
  return { tax: Math.max(0, Math.floor((t * pct) / 100) - minus), pct };
}

/** 復興特別所得税を足して 100 円未満を切り捨てる */
export const withReconstruction = (base: number) => floorTo(Number(divRound(BigInt(Math.max(0, base)) * BigInt(1000 + RECONSTRUCTION_PERMIL), 1000n, 'floor')), 100);

export function taxOf(inp: TaxInput): TaxResult {
  const salary = Math.max(0, inp.salary);
  const social = Math.max(0, inp.social);
  const dg = Math.max(0, inp.dg | 0);
  const ds = Math.max(0, inp.ds | 0);
  const de = Math.max(0, inp.de | 0);
  const extra = Math.max(0, inp.extraIncome ?? 0);
  const extraR = Math.max(0, inp.extraResident ?? 0);

  // 所得税
  const ei = employmentIncome(salary);
  const basic = lookup(BASIC_DEDUCTION, ei);
  const step = SPOUSE_STEPS.find(([upper]) => ei <= upper)!;
  const spouse = inp.spouse ? step[1] : 0;
  const dependents = dg * DEPENDENT_DEDUCTION.general.income + ds * DEPENDENT_DEDUCTION.specific.income + de * DEPENDENT_DEDUCTION.elderly.income;
  const total = social + basic + spouse + dependents + extra;
  const taxable = floorTo(ei - total, 1000);
  const { tax: calcTax, pct: marginalPct } = calcIncomeTax(taxable);
  const credit = ei <= HOUSING_INCOME_LIMIT ? Math.max(0, inp.housingCredit ?? 0) : 0;
  const housingUsed = Math.min(calcTax, credit);
  const housingLeft = credit - housingUsed;
  const incomeTax = withReconstruction(calcTax - housingUsed);

  // 住民税（標準税率・1 級地の非課税判定。payroll.ts と同じ）
  const eiR = employmentIncome(salary, EMPLOYMENT_DEDUCTION_RESIDENT);
  const people = 1 + (inp.spouse ? 1 : 0) + dg + ds + de;
  const hasDep = people > 1;
  const exemptIncome = eiR <= RESIDENT_EXEMPT.perPerson * people + RESIDENT_EXEMPT.base + (hasDep ? RESIDENT_EXEMPT.depAddIncome : 0);
  const exemptCapita = eiR <= RESIDENT_EXEMPT.perPerson * people + RESIDENT_EXEMPT.base + (hasDep ? RESIDENT_EXEMPT.depAddCapita : 0);
  const basicR = lookup(BASIC_DEDUCTION_RESIDENT, eiR);
  const spouseR = inp.spouse ? step[2] : 0;
  const depR = dg * DEPENDENT_DEDUCTION.general.resident + ds * DEPENDENT_DEDUCTION.specific.resident + de * DEPENDENT_DEDUCTION.elderly.resident;
  const residentTaxable = floorTo(eiR - social - basicR - spouseR - depR - extraR, 1000);
  const personalDiff = ADJUST_DIFF.basic + (inp.spouse ? ADJUST_DIFF.spouse : 0) + dg * ADJUST_DIFF.general + ds * ADJUST_DIFF.specific + de * ADJUST_DIFF.elderly;
  let residentIncome = 0;
  if (!exemptIncome && residentTaxable > 0) {
    const adjBase = residentTaxable <= 2_000_000 ? Math.min(personalDiff, residentTaxable) : Math.max(personalDiff - (residentTaxable - 2_000_000), 50_000);
    const adjust = eiR <= 25_000_000 ? Math.floor((adjBase * 5) / 100) : 0;
    residentIncome = floorTo(Math.floor((residentTaxable * RESIDENT_RATE) / 100) - adjust, 100);
  }
  const housingResident = Math.min(housingLeft, Math.floor((taxable * HOUSING_RESIDENT.pct) / 100), HOUSING_RESIDENT.max, residentIncome);
  const residentAfter = residentIncome - housingResident;
  const residentCapita = exemptCapita ? 0 : RESIDENT_PER_CAPITA;
  return {
    ei,
    deductions: { social, basic, spouse, dependents, extra, total },
    taxable,
    calcTax,
    marginalPct,
    housingUsed,
    housingLeft,
    incomeTax,
    residentTaxable,
    personalDiff,
    residentIncome,
    housingResident,
    residentAfter,
    residentCapita,
    resident: residentAfter + residentCapita,
  };
}

/** 社会保険料の年額の目安（手取り計算と同じ。賞与なし・協会けんぽ東京の想定） */
export function estimateSocial(salary: number, age: AgeBand = 'u40'): number {
  if (salary <= 0) return 0;
  return payroll({ monthly: Math.floor(salary / 12), bonusEach: 0, bonusTimes: 0, annual: salary, age, spouse: false, depGeneral: 0, depSpecific: 0, depElderly: 0 }).year.social;
}

// ───────── ふるさと納税 ─────────

/** ふるさと納税の税率判定に使う所得税率（%）。住民税の課税総所得金額 − 人的控除差調整額 で判定し、0 未満なら 0（= 特例分 90%） */
export function furusatoRatePct(r: TaxResult): number {
  const base = r.residentTaxable - r.personalDiff;
  if (base < 0) return 0;
  return INCOME_TAX_TABLE.find(([upper]) => base <= upper)![1];
}

/** 特例分の割合（10 万分率）: 90% − 所得税率 × 1.021 → 90000 − 1021 × 税率 */
const specialRatio = (pct: number) => BigInt(FURUSATO.specialBasePct * 1000 - (1000 + RECONSTRUCTION_PERMIL) * pct);

export type FurusatoLimit = {
  /** 自己負担 2,000 円で済む寄附額の上限（1 円単位、切り捨て） */
  limit: number;
  ratePct: number;
  /** 特例分の割合（%、表示用の文字列） */
  specialPct: string;
  /** 特例分の上限（所得割 × 20%） */
  specialCap: number;
  tax: TaxResult;
};

/** 控除上限 ＝ 住民税所得割額 × 20% ÷（90% − 所得税率 × 1.021）＋ 2,000 円 */
export function furusatoLimit(tax: TaxResult): FurusatoLimit {
  const ratePct = furusatoRatePct(tax);
  const ratio = specialRatio(ratePct);
  const cap = Math.floor((tax.residentIncome * FURUSATO.specialCapPct) / 100);
  const limit = tax.residentIncome > 0 ? Number((BigInt(tax.residentIncome) * BigInt(FURUSATO.specialCapPct) * 1000n) / ratio) + FURUSATO.selfPay : 0;
  return { limit, ratePct, specialPct: ratToString(rat(ratio, 1000n), 3), specialCap: cap, tax };
}

export type DonationEffect = {
  donation: number;
  /** 所得税が減る額（確定申告のとき） */
  incomeCut: number;
  /** 住民税が減る額（基本分・特例分・申告特例控除） */
  residentCut: number;
  basic: number;
  special: number;
  oneStop: number;
  /** 実質の自己負担 */
  burden: number;
};

/**
 * 寄附したときに税金がいくら減るか（確定申告 or ワンストップ特例）。
 * 住民税の税額控除は所得割（住宅ローン控除の後）を超えて引けない。
 */
export function donationEffect(inp: TaxInput, donation: number, method: 'onestop' | 'shinkoku'): DonationEffect {
  const before = taxOf(inp);
  const D = Math.max(0, donation);
  const over = Math.max(0, D - FURUSATO.selfPay);
  const ratePct = furusatoRatePct(before);
  const ratio = specialRatio(ratePct);
  const basicBase = Math.max(0, Math.min(D, Math.floor((before.ei * FURUSATO.residentCapPct) / 100)) - FURUSATO.selfPay);
  const basic = Math.floor((basicBase * FURUSATO.basicPct) / 100);
  const specialCap = Math.floor((before.residentIncome * FURUSATO.specialCapPct) / 100);
  const special = Math.min(Number((BigInt(over) * ratio) / 100_000n), specialCap);
  if (method === 'onestop') {
    // 申告特例控除 ＝ 特例分 × 所得税率 × 1.021 ÷（90% − 所得税率 × 1.021）
    const oneStop = Number((BigInt(special) * BigInt((1000 + RECONSTRUCTION_PERMIL) * ratePct)) / ratio);
    const residentCut = Math.min(before.residentAfter, basic + special + oneStop);
    return { donation: D, incomeCut: 0, residentCut, basic, special, oneStop, burden: D - residentCut };
  }
  const ded = Math.max(0, Math.min(D, Math.floor((before.ei * FURUSATO.incomeCapPct) / 100)) - FURUSATO.selfPay);
  const after = taxOf({ ...inp, extraIncome: (inp.extraIncome ?? 0) + ded });
  const incomeCut = before.incomeTax - after.incomeTax;
  // 寄附金控除で所得税が減ると、引ききれない住宅ローン控除が住民税に回ることがある
  const residentCut = before.residentAfter - Math.max(0, after.residentAfter - basic - special);
  return { donation: D, incomeCut, residentCut, basic, special, oneStop: 0, burden: D - incomeCut - residentCut };
}

// ───────── 生命保険料・地震保険料 ─────────

const insStep = (table: Array<[number, number, number, number]>, paid: number) => {
  const p = Math.max(0, paid);
  if (p === 0) return 0;
  const [, num, den, plus] = table.find(([upper]) => p <= upper)!;
  return num === 0 ? plus : Math.ceil((p * num) / den) + plus; // 1 円未満切り上げ
};

export type Insurance = { general: number; care: number; pension: number; quake: number; under23: boolean };

export function insuranceDeduction(ins: Insurance) {
  const gTable = ins.under23 ? LIFE_INS_INCOME_CHILD : LIFE_INS_INCOME;
  const income = { general: insStep(gTable, ins.general), care: insStep(LIFE_INS_INCOME, ins.care), pension: insStep(LIFE_INS_INCOME, ins.pension) };
  const resident = { general: insStep(LIFE_INS_RESIDENT, ins.general), care: insStep(LIFE_INS_RESIDENT, ins.care), pension: insStep(LIFE_INS_RESIDENT, ins.pension) };
  const lifeIncome = Math.min(LIFE_INS_INCOME_TOTAL, income.general + income.care + income.pension);
  const lifeResident = Math.min(LIFE_INS_RESIDENT_TOTAL, resident.general + resident.care + resident.pension);
  const quake = Math.max(0, ins.quake);
  return {
    income,
    resident,
    lifeIncome,
    lifeResident,
    quakeIncome: Math.min(QUAKE.incomeMax, quake),
    quakeResident: Math.min(QUAKE.residentMax, Math.floor(quake / 2)),
  };
}

// ───────── 年末調整 ─────────

export type NenmatsuInput = TaxInput & {
  /** 1 年間に源泉徴収された所得税（給与明細の所得税の合計） */
  withheld: number;
  ins: Insurance;
  /** iDeCo・小規模企業共済などの掛金（全額控除） */
  ideco: number;
};

export function nenmatsu(inp: NenmatsuInput) {
  const ins = insuranceDeduction(inp.ins);
  const ideco = Math.max(0, inp.ideco);
  const extraIncome = ins.lifeIncome + ins.quakeIncome + ideco + (inp.extraIncome ?? 0);
  const extraResident = ins.lifeResident + ins.quakeResident + ideco + (inp.extraResident ?? 0);
  const tax = taxOf({ ...inp, extraIncome, extraResident });
  const base = taxOf({ ...inp, extraIncome: 0, extraResident: 0, housingCredit: 0 });
  const diff = Math.max(0, inp.withheld) - tax.incomeTax;
  return {
    tax,
    ins,
    ideco,
    annualTax: tax.incomeTax,
    /** プラスなら還付（戻る）、マイナスなら追加で納める */
    diff,
    /** 保険料・iDeCo・住宅ローン控除で減った所得税と、翌年度の住民税 */
    savedIncome: base.incomeTax - tax.incomeTax,
    savedResident: base.resident - tax.resident,
    overLimit: Math.max(0, inp.salary) > 20_000_000,
  };
}

// ───────── 医療費控除 ─────────

export function medicalDeduction(paid: number, covered: number, totalIncome: number) {
  const floor = Math.min(MEDICAL.floor, Math.floor((Math.max(0, totalIncome) * MEDICAL.floorPct) / 100));
  const net = Math.max(0, paid - Math.max(0, covered));
  return { floor, net, deduction: Math.min(MEDICAL.max, Math.max(0, net - floor)) };
}

export const selfMedDeduction = (otc: number) => Math.min(MEDICAL.selfMedMax, Math.max(0, otc - MEDICAL.selfMedFloor));

export type MedicalInput = TaxInput & { paid: number; covered: number; otc: number };

export function iryouhi(inp: MedicalInput) {
  const before = taxOf(inp);
  const med = medicalDeduction(inp.paid, inp.covered, before.ei);
  const self = selfMedDeduction(inp.otc);
  const effect = (d: number) => {
    const after = taxOf({ ...inp, extraIncome: (inp.extraIncome ?? 0) + d, extraResident: (inp.extraResident ?? 0) + d });
    return { deduction: d, incomeCut: before.incomeTax - after.incomeTax, residentCut: before.resident - after.resident };
  };
  const normal = effect(med.deduction);
  const selfMed = effect(self);
  const best: 'normal' | 'self' | 'none' =
    normal.deduction === 0 && selfMed.deduction === 0 ? 'none' : selfMed.incomeCut + selfMed.residentCut > normal.incomeCut + normal.residentCut || (selfMed.deduction > normal.deduction && selfMed.incomeCut + selfMed.residentCut === normal.incomeCut + normal.residentCut) ? 'self' : 'normal';
  // 医療費があと いくら で控除が始まるか
  const toStart = Math.max(0, med.floor - med.net + 1);
  return { before, med, self, normal, selfMed, best, toStart, marginalPct: before.marginalPct };
}

// ───────── 住宅ローン控除 ─────────

export type Build = 'new' | 'used';

export function housingRule(year: number, build: Build, kind: HousingKind, kosodate: boolean) {
  const rule = HOUSING_RULES.find((r) => year >= r.from && year <= r.to);
  if (!rule) return null;
  const limits = build === 'new' ? (kosodate && rule.newKosodate) || rule.newLimit : (kosodate && rule.usedKosodate) || rule.usedLimit;
  const years = build === 'new' ? rule.newYears : rule.usedYears;
  return { limit: limits[kind], years: years[kind], rule, kosodateApplied: kosodate && !!(build === 'new' ? rule.newKosodate : rule.usedKosodate) };
}

const housingRat = parseDecimal(HOUSING_RATE)!;

/** 控除額 ＝ min(年末残高, 借入限度額) × 0.7% → 100 円未満切り捨て */
export const housingCreditOf = (balance: number, limit: number) => floorTo(Number(divRound(BigInt(Math.min(Math.max(0, balance), limit)) * housingRat.n, housingRat.d * 100n, 'floor')), 100);

export function housingEffect(inp: TaxInput, credit: number) {
  const before = taxOf({ ...inp, housingCredit: 0 });
  const after = taxOf({ ...inp, housingCredit: credit });
  const incomeCut = before.incomeTax - after.incomeTax;
  const residentCut = before.resident - after.resident;
  return { before, after, credit, incomeCut, residentCut, total: incomeCut + residentCut, unused: Math.max(0, credit - after.housingUsed - after.housingResident) };
}

/** 借入条件から各年末の残高を出し、控除期間の各年の控除額と、実際に減る税額の目安を並べる（収入は毎年同じと仮定） */
export function housingYears(inp: TaxInput, o: { principal: number; ratePct: string; years: number; moveMonth: number; limit: number; term: number; startYear: number }) {
  const r = parseDecimal(o.ratePct) ?? parseDecimal('0')!;
  const months = Math.max(1, Math.min(50, o.years | 0)) * 12;
  const s = schedule(Math.max(0, o.principal), r, months, 'equal-payment');
  const firstYearPays = Math.max(0, 12 - Math.min(12, Math.max(1, o.moveMonth | 0)));
  const rows: Array<{ year: number; balance: number; credit: number; cut: number }> = [];
  for (let k = 0; k < o.term; k++) {
    const paid = firstYearPays + 12 * k;
    const balance = paid === 0 ? Math.max(0, o.principal) : paid > s.rows.length ? 0 : s.rows[paid - 1].balance;
    const credit = housingCreditOf(balance, o.limit);
    rows.push({ year: o.startYear + k, balance, credit, cut: housingEffect(inp, credit).total });
  }
  return { rows, totalCredit: rows.reduce((a, x) => a + x.credit, 0), totalCut: rows.reduce((a, x) => a + x.cut, 0), payment: s.firstPayment };
}
