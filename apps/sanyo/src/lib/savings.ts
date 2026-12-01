/**
 * 積立・複利。毎月はじめに積み立て、月末に「残高 × 年利 ÷ 12」の運用益がつく（月複利）とする。
 * 残高は銭（1/100 円）の整数で持ち、運用益は毎月 1 銭未満切り捨て。表示は円未満切り捨て。
 */
import { CAPITAL_GAINS_TAX } from '../config/rates.ts';
import { divRound, parseDecimal, rat, type Rat } from './num.ts';

export type SavingsInput = {
  initial: number;
  monthly: number;
  annualPct: Rat;
  years: number;
  /** 年率のインフレ（%）。null なら考えない */
  inflationPct?: Rat | null;
  /** 運用益に税金がかかる（一般・特定口座）。false なら NISA など非課税 */
  taxable?: boolean;
  /** 毎年の積立額の増額（円/月）。0 なら一定 */
  stepUp?: number;
};

export type YearRow = { year: number; contributed: number; balance: number; gain: number; real: number | null };

export type SavingsResult = {
  rows: YearRow[];
  contributed: number;
  balance: number;
  gain: number;
  tax: number;
  afterTax: number;
  /** 最終残高をインフレで割り引いた「今のお金の価値」 */
  real: number | null;
};

/** 月数ぶん積み立てたあとの残高（銭）を返す。onYear で年末ごとの値を受け取れる */
function run(inp: SavingsInput, months: number, onYear?: (y: number, balanceSen: bigint, contributed: number) => void): { balanceSen: bigint; contributed: number } {
  const a = inp.annualPct.n;
  const b = inp.annualPct.d * 1200n; // 月利 = a / b
  let bal = BigInt(Math.max(0, inp.initial)) * 100n;
  let contributed = Math.max(0, inp.initial);
  for (let m = 1; m <= months; m++) {
    const yearIdx = Math.floor((m - 1) / 12);
    const monthly = Math.max(0, inp.monthly + (inp.stepUp ?? 0) * yearIdx);
    bal += BigInt(monthly) * 100n;
    contributed += monthly;
    if (a !== 0n) bal += (bal * a) / b;
    if (m % 12 === 0 || m === months) onYear?.(Math.ceil(m / 12), bal, contributed);
  }
  return { balanceSen: bal, contributed };
}

/** 金額をインフレ率で y 年ぶん割り引く（円未満切り捨て） */
export function deflate(amount: number, inflationPct: Rat, years: number): number {
  // amount / (1 + i)^y, i = n/(100d) → amount × (100d)^y / (100d + n)^y
  const D = inflationPct.d * 100n;
  const N = D + inflationPct.n;
  if (N <= 0n) return amount;
  return Number(divRound(BigInt(amount) * D ** BigInt(years), N ** BigInt(years), 'floor'));
}

export function simulate(inp: SavingsInput): SavingsResult {
  const months = Math.max(0, Math.round(inp.years * 12));
  const rows: YearRow[] = [];
  const infl = inp.inflationPct ?? null;
  const { balanceSen, contributed } = run(inp, months, (y, bal, c) => {
    const balance = Number(bal / 100n);
    rows.push({ year: y, contributed: c, balance, gain: balance - c, real: infl ? deflate(balance, infl, y) : null });
  });
  const balance = Number(balanceSen / 100n);
  const gain = balance - contributed;
  const taxRate = parseDecimal(CAPITAL_GAINS_TAX)!;
  const tax = inp.taxable && gain > 0 ? Number(divRound(BigInt(gain) * taxRate.n, taxRate.d * 100n, 'floor')) : 0;
  return {
    rows,
    contributed,
    balance,
    gain,
    tax,
    afterTax: balance - tax,
    real: infl ? deflate(balance - tax, infl, Math.round(months / 12)) : null,
  };
}

/** 目標額に届く毎月の積立額（円、最小の整数）。届かない設定なら null */
export function requiredMonthly(target: number, inp: Omit<SavingsInput, 'monthly'>): number | null {
  const months = Math.max(0, Math.round(inp.years * 12));
  if (months === 0) return null;
  const reach = (m: number) => {
    const r = simulate({ ...inp, monthly: m });
    return (inp.taxable ? r.afterTax : r.balance) >= target;
  };
  if (reach(0)) return 0;
  let lo = 0;
  let hi = Math.max(1, Math.ceil(target / months));
  while (!reach(hi)) {
    hi *= 2;
    if (hi > 1e12) return null;
  }
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (reach(mid)) hi = mid;
    else lo = mid;
  }
  return hi;
}

/** 目標額に届くまでの月数（100 年以内）。届かなければ null */
export function monthsToTarget(target: number, inp: Omit<SavingsInput, 'years'>): number | null {
  const a = inp.annualPct.n;
  const b = inp.annualPct.d * 1200n;
  let bal = BigInt(Math.max(0, inp.initial)) * 100n;
  const goal = BigInt(target) * 100n;
  if (bal >= goal) return 0;
  for (let m = 1; m <= 1200; m++) {
    const monthly = Math.max(0, inp.monthly + (inp.stepUp ?? 0) * Math.floor((m - 1) / 12));
    bal += BigInt(monthly) * 100n;
    if (a !== 0n) bal += (bal * a) / b;
    if (bal >= goal) return m;
  }
  return null;
}

/** 一括で預けた元本が r% で何年後に 2 倍になるか（72 の法則の比較用、近似） */
export const ruleOf72 = (pct: Rat) => (pct.n > 0n ? rat(72n * pct.d, pct.n) : null);
