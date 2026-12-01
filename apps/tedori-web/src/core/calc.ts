/** 計算の中心。Chrome 拡張 apps/chrome-ext/src/core/calc.ts から複製（拡張側は変更しない）。 */
import { MAX_PRICE } from './config.ts';
import type { CalcInput, CalcResult, PlatformConfig, Rounding } from './types.ts';

const isAmount = (n: unknown, min: number): n is number =>
  typeof n === 'number' && Number.isInteger(n) && n >= min && n <= MAX_PRICE;

/** 整数のまま numerator / denominator を丸める（numerator >= 0, denominator > 0） */
function divRound(numerator: number, denominator: number, rounding: Rounding): number {
  switch (rounding) {
    case 'ceil':
      return Math.floor((numerator + denominator - 1) / denominator);
    case 'round':
      return Math.floor((numerator * 2 + denominator) / (denominator * 2));
    default:
      return Math.floor(numerator / denominator);
  }
}

/** 販売手数料（円）。price * permille / 1000 を整数演算で丸める */
export function calcFee(price: number, feePermille: number, rounding: Rounding = 'floor'): number {
  return divRound(price * feePermille, 1000, rounding);
}

/** 利益率（千分率の整数、四捨五入。負の値も対称に丸める） */
export function marginPermille(profit: number, price: number): number {
  const abs = divRound(Math.abs(profit) * 1000, price, 'round');
  return profit < 0 ? -abs : abs;
}

/** 入力が不正（価格が 1 未満・小数・上限超えなど）なら null */
export function calcResult(input: CalcInput, platform: PlatformConfig): CalcResult | null {
  const { price, cost, shipping, otherCost } = input;
  if (!isAmount(price, 1)) return null;
  if (!isAmount(cost, 0) || !isAmount(shipping, 0) || !isAmount(otherCost, 0)) return null;
  if (!Number.isInteger(platform.feePermille) || platform.feePermille < 0 || platform.feePermille > 1000) {
    return null;
  }
  const fee = calcFee(price, platform.feePermille, platform.rounding);
  const ship = input.sellerPaysShipping ? shipping : 0;
  const payout = price - fee - ship;
  const profit = payout - cost - otherCost;
  return {
    fee,
    shipping: ship,
    payout,
    profit,
    marginPermille: marginPermille(profit, price),
    isLoss: profit < 0,
  };
}

export interface CompareRow {
  platform: PlatformConfig;
  result: CalcResult;
  best: boolean;
}

/** 全出品先を同時に計算。最大手取りの行だけ best: true（同額なら並び順で先頭） */
export function compareAll(input: CalcInput, platforms: PlatformConfig[]): CompareRow[] | null {
  const rows: CompareRow[] = [];
  for (const platform of platforms) {
    const result = calcResult(input, platform);
    if (!result) return null;
    rows.push({ platform, result, best: false });
  }
  let bestIdx = -1;
  rows.forEach((r, i) => {
    if (bestIdx < 0 || r.result.payout > rows[bestIdx].result.payout) bestIdx = i;
  });
  if (bestIdx >= 0) rows[bestIdx].best = true;
  return rows;
}

export type ReverseInput = Omit<CalcInput, 'price'> & { targetProfit: number };

/**
 * 目標利益を得るのに必要な最小の販売価格。上限内で達成できなければ null。
 * 利益は販売価格に対して単調非減少（料率 ≤ 100%）なので二分探索で求める。
 */
export function reversePrice(input: ReverseInput, platform: PlatformConfig): number | null {
  const { targetProfit } = input;
  if (!Number.isInteger(targetProfit) || Math.abs(targetProfit) > MAX_PRICE) return null;
  const profitAt = (price: number) => calcResult({ ...input, price }, platform)?.profit ?? null;
  const top = profitAt(MAX_PRICE);
  if (top === null || top < targetProfit) return null;
  let lo = 1;
  let hi = MAX_PRICE;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if ((profitAt(mid) as number) >= targetProfit) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}

/** 表示用: 497 → "49.7%" */
export function formatPermille(permille: number): string {
  const sign = permille < 0 ? '-' : '';
  const abs = Math.abs(permille);
  return `${sign}${Math.floor(abs / 10)}.${abs % 10}%`;
}

const yen = new Intl.NumberFormat('ja-JP');
/** 表示用: 2490 → "¥2,490"、-50 → "-¥50" */
export function formatYen(n: number): string {
  return n < 0 ? `-¥${yen.format(-n)}` : `¥${yen.format(n)}`;
}
