/**
 * 給与の手取りの概算（会社員・協会けんぽ・年末調整あり、の想定）。前提値は config/rates.ts。
 * 金額は整数円、保険料は銭単位の有理数で計算し、給与天引きのルール（50 銭以下切り捨て・50 銭超切り上げ）で円にする。
 */
import {
  ADJUST_DIFF,
  BASIC_DEDUCTION,
  BASIC_DEDUCTION_RESIDENT,
  CARE_RATE,
  DEPENDENT_DEDUCTION,
  EMPLOYMENT_DEDUCTION,
  EMPLOYMENT_DEDUCTION_RESIDENT,
  EMPLOYMENT_RATE_PERMIL,
  HEALTH_BONUS_CAP_YEAR,
  HEALTH_GRADES,
  HEALTH_RATE,
  INCOME_TAX_TABLE,
  KODOMO_RATE,
  PENSION_BONUS_CAP_ONCE,
  PENSION_MAX,
  PENSION_MIN,
  PENSION_RATE,
  RECONSTRUCTION_PERMIL,
  RESIDENT_EXEMPT,
  RESIDENT_PER_CAPITA,
  RESIDENT_RATE,
  SPOUSE_STEPS,
} from '../config/rates.ts';
import { divRound, parseDecimal, rat, type Rat } from './num.ts';

export type AgeBand = 'u40' | '40to64' | '65to69' | 'o70';
export const AGE_LABEL: Record<AgeBand, string> = { u40: '39 歳以下', '40to64': '40〜64 歳', '65to69': '65〜69 歳', o70: '70 歳以上' };

export type PayrollInput = {
  /** 月給（額面・交通費などの手当を含む） */
  monthly: number;
  /** 賞与 1 回あたりの額面 */
  bonusEach: number;
  /** 賞与の回数（年） */
  bonusTimes: number;
  age: AgeBand;
  /** 配偶者控除の対象の配偶者がいる */
  spouse: boolean;
  /** 扶養親族（16 歳以上）: 一般・特定（19〜22 歳）・老人（70 歳以上） */
  depGeneral: number;
  depSpecific: number;
  depElderly: number;
  /** 年収を直接指定する（年収から月給を割り出したときの端数を含める）。未指定なら 月給 × 12 + 賞与 */
  annual?: number;
  /** 健康保険料率（労使合計 %）。未指定なら既定値 */
  healthRate?: string;
};

/** 50 銭以下切り捨て・50 銭超切り上げ（給与から控除する保険料の端数処理） */
export function roundHalfDownYen(x: Rat): number {
  const q = x.n / x.d;
  const r = x.n % x.d;
  return Number(2n * r > x.d ? q + 1n : q);
}

/** 健康保険の標準報酬月額 */
export function standardMonthly(pay: number): number {
  let std = HEALTH_GRADES[0][1];
  for (const [lower, s] of HEALTH_GRADES) if (pay >= lower) std = s;
  return std;
}

/** 厚生年金の標準報酬月額（8.8 万〜65 万円） */
export const pensionStandard = (pay: number) => Math.min(PENSION_MAX, Math.max(PENSION_MIN, standardMonthly(pay)));

const pct = (s: string) => parseDecimal(s)!; // % の有理数（例 9.85）

/** 標準額 × 率（%）÷ 2（本人負担）を 50 銭ルールで */
const half = (std: number, ratePct: Rat) => roundHalfDownYen(rat(BigInt(std) * ratePct.n, ratePct.d * 200n));

/** 給与所得控除後の金額（給与所得） */
export function employmentIncome(income: number, table = EMPLOYMENT_DEDUCTION): number {
  if (income <= 0) return 0;
  // 年末調整の表（収入 660 万円未満）は 4,000 円単位で計算する。ここでは 220 万円以上 660 万円未満に適用（簡略化）
  const a = income >= 2_200_000 && income < 6_600_000 ? Math.floor(income / 4000) * 4000 : income;
  for (const [upper, ratePct, plus] of table) {
    if (income <= upper) {
      const ded = ratePct ? Math.floor((a * ratePct) / 100) + plus : plus;
      return Math.max(0, income - Math.min(income, ded));
    }
  }
  return 0;
}

export const lookup = (table: Array<[number, number]>, v: number) => table.find(([upper]) => v <= upper)![1];

/** 所得税（復興特別所得税を含む。課税所得は 1,000 円未満切り捨て、税額は 100 円未満切り捨て） */
export function incomeTax(taxable: number): { base: number; total: number } {
  const t = Math.floor(Math.max(0, taxable) / 1000) * 1000;
  const [, ratePct, minus] = INCOME_TAX_TABLE.find(([upper]) => t <= upper)!;
  const base = Math.max(0, Math.floor((t * ratePct) / 100) - minus);
  const total = Math.floor(Number(divRound(BigInt(base) * BigInt(1000 + RECONSTRUCTION_PERMIL), 1000n, 'floor')) / 100) * 100;
  return { base, total };
}

export type PayrollResult = {
  annual: number;
  bonusTotal: number;
  std: { health: number; pension: number };
  monthly: { health: number; care: number; kodomo: number; pension: number; employment: number; social: number; incomeTax: number; resident: number; takeHome: number };
  bonus: { health: number; care: number; kodomo: number; pension: number; employment: number; social: number; takeHomeEach: number };
  year: {
    health: number;
    care: number;
    kodomo: number;
    pension: number;
    employment: number;
    social: number;
    incomeTax: number;
    resident: number;
    residentIncome: number;
    residentCapita: number;
    takeHome: number;
  };
  employmentIncome: number;
  deductions: { social: number; basic: number; spouse: number; dependents: number; total: number };
  taxable: number;
  residentTaxable: number;
  /** 手取り率（手取り ÷ 額面） */
  ratio: Rat;
};

export function payroll(inp: PayrollInput): PayrollResult {
  const monthly = Math.max(0, inp.monthly);
  const times = Math.max(0, Math.min(4, Math.floor(inp.bonusTimes)));
  const bonusEach = times > 0 ? Math.max(0, inp.bonusEach) : 0;
  const bonusTotal = bonusEach * times;
  const annual = inp.annual !== undefined ? Math.max(monthly * 12 + bonusTotal, inp.annual) : monthly * 12 + bonusTotal;

  const healthRate = pct(inp.healthRate && parseDecimal(inp.healthRate) ? inp.healthRate : HEALTH_RATE);
  const careOn = inp.age === '40to64';
  const pensionOn = inp.age !== 'o70';
  const careRate = pct(CARE_RATE);
  const kodomoRate = pct(KODOMO_RATE);
  const pensionRate = pct(PENSION_RATE);
  const empRate = parseDecimal(EMPLOYMENT_RATE_PERMIL)!;

  // 毎月
  const stdH = standardMonthly(monthly);
  const stdP = pensionStandard(monthly);
  const m = {
    health: monthly > 0 ? half(stdH, healthRate) : 0,
    care: monthly > 0 && careOn ? half(stdH, careRate) : 0,
    kodomo: monthly > 0 ? half(stdH, kodomoRate) : 0,
    pension: monthly > 0 && pensionOn ? half(stdP, pensionRate) : 0,
    employment: roundHalfDownYen(rat(BigInt(monthly) * empRate.n, empRate.d * 1000n)),
  };
  const mSocial = m.health + m.care + m.kodomo + m.pension + m.employment;

  // 賞与（標準賞与額 = 1,000 円未満切り捨て。健保は年度累計 573 万円、厚年は 1 回 150 万円が上限）
  const b = { health: 0, care: 0, kodomo: 0, pension: 0, employment: 0 };
  let healthCum = 0;
  for (let i = 0; i < times; i++) {
    const std = Math.floor(bonusEach / 1000) * 1000;
    const h = Math.max(0, Math.min(std, HEALTH_BONUS_CAP_YEAR - healthCum));
    healthCum += h;
    const p = Math.min(std, PENSION_BONUS_CAP_ONCE);
    b.health += half(h, healthRate);
    if (careOn) b.care += half(h, careRate);
    b.kodomo += half(h, kodomoRate);
    if (pensionOn) b.pension += half(p, pensionRate);
    b.employment += roundHalfDownYen(rat(BigInt(bonusEach) * empRate.n, empRate.d * 1000n));
  }
  const bSocial = b.health + b.care + b.kodomo + b.pension + b.employment;

  const y = {
    health: m.health * 12 + b.health,
    care: m.care * 12 + b.care,
    kodomo: m.kodomo * 12 + b.kodomo,
    pension: m.pension * 12 + b.pension,
    employment: m.employment * 12 + b.employment,
  };
  const social = y.health + y.care + y.kodomo + y.pension + y.employment;

  // 所得税（年末調整ベース）
  const ei = employmentIncome(annual);
  const basic = lookup(BASIC_DEDUCTION, ei);
  const spouseStep = SPOUSE_STEPS.find(([upper]) => ei <= upper)!;
  const spouse = inp.spouse ? spouseStep[1] : 0;
  const dg = Math.max(0, inp.depGeneral | 0);
  const ds = Math.max(0, inp.depSpecific | 0);
  const de = Math.max(0, inp.depElderly | 0);
  const dependents = dg * DEPENDENT_DEDUCTION.general.income + ds * DEPENDENT_DEDUCTION.specific.income + de * DEPENDENT_DEDUCTION.elderly.income;
  const dedTotal = social + basic + spouse + dependents;
  const taxable = Math.floor(Math.max(0, ei - dedTotal) / 1000) * 1000;
  const it = incomeTax(taxable).total;

  // 住民税（この収入に対して翌年度に課される額。標準税率・1 級地）
  const eiR = employmentIncome(annual, EMPLOYMENT_DEDUCTION_RESIDENT);
  const people = 1 + (inp.spouse ? 1 : 0) + dg + ds + de;
  const hasDep = people > 1;
  const exemptIncome = eiR <= RESIDENT_EXEMPT.perPerson * people + RESIDENT_EXEMPT.base + (hasDep ? RESIDENT_EXEMPT.depAddIncome : 0);
  const exemptCapita = eiR <= RESIDENT_EXEMPT.perPerson * people + RESIDENT_EXEMPT.base + (hasDep ? RESIDENT_EXEMPT.depAddCapita : 0);
  const basicR = lookup(BASIC_DEDUCTION_RESIDENT, eiR);
  const spouseR = inp.spouse ? spouseStep[2] : 0;
  const depR = dg * DEPENDENT_DEDUCTION.general.resident + ds * DEPENDENT_DEDUCTION.specific.resident + de * DEPENDENT_DEDUCTION.elderly.resident;
  const residentTaxable = Math.floor(Math.max(0, eiR - social - basicR - spouseR - depR) / 1000) * 1000;
  let residentIncome = 0;
  if (!exemptIncome && residentTaxable > 0) {
    const diff = ADJUST_DIFF.basic + (inp.spouse ? ADJUST_DIFF.spouse : 0) + dg * ADJUST_DIFF.general + ds * ADJUST_DIFF.specific + de * ADJUST_DIFF.elderly;
    const adjBase = residentTaxable <= 2_000_000 ? Math.min(diff, residentTaxable) : Math.max(diff - (residentTaxable - 2_000_000), 50_000);
    const adjust = eiR <= 25_000_000 ? Math.floor((adjBase * 5) / 100) : 0;
    residentIncome = Math.max(0, Math.floor((Math.floor((residentTaxable * RESIDENT_RATE) / 100) - adjust) / 100) * 100);
  }
  const residentCapita = exemptCapita ? 0 : RESIDENT_PER_CAPITA;
  const resident = residentIncome + residentCapita;

  const takeHome = annual - social - it - resident;
  // 月ごとの目安: 所得税は給与と賞与の額で按分、住民税は 12 等分（端数は切り捨て）
  const itMonthly = annual > 0 ? Math.floor((it * monthly) / annual) : 0;
  const itBonusEach = times > 0 && annual > 0 ? Math.floor((it * bonusEach) / annual) : 0;
  const residentMonthly = Math.floor(resident / 12);

  return {
    annual,
    bonusTotal,
    std: { health: stdH, pension: stdP },
    monthly: { ...m, social: mSocial, incomeTax: itMonthly, resident: residentMonthly, takeHome: monthly - mSocial - itMonthly - residentMonthly },
    bonus: { ...b, social: bSocial, takeHomeEach: times > 0 ? bonusEach - Math.floor(bSocial / times) - itBonusEach : 0 },
    year: { ...y, social, incomeTax: it, resident, residentIncome, residentCapita, takeHome },
    employmentIncome: ei,
    deductions: { social, basic, spouse, dependents, total: dedTotal },
    taxable,
    residentTaxable,
    ratio: annual > 0 ? rat(BigInt(takeHome), BigInt(annual)) : rat(0n),
  };
}

/** 年収と賞与の月数から月給と賞与 1 回の額に分ける（賞与月数 4 なら 年収 ÷ 16 が月給、賞与は 2 回で 2 か月分ずつ） */
export function splitAnnual(annual: number, bonusMonths: Rat, times: number): { monthly: number; bonusEach: number } {
  if (times <= 0 || bonusMonths.n <= 0n) return { monthly: Math.floor(annual / 12), bonusEach: 0 };
  const denom = rat(12n * bonusMonths.d + bonusMonths.n, bonusMonths.d); // 12 + 賞与月数
  const monthly = Number((BigInt(annual) * denom.d) / denom.n);
  const bonusEach = Math.floor((annual - monthly * 12) / times);
  return { monthly, bonusEach };
}
