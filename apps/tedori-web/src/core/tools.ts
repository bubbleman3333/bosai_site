/** 逆算（利益率）・値下げシミュレーション・キリのいい価格。calc.ts の上に作る */
import { calcResult, reversePrice, type ReverseInput } from './calc.ts';
import { MAX_PRICE } from './config.ts';
import type { CalcInput, CalcResult, PlatformConfig } from './types.ts';

export type BaseInput = Omit<CalcInput, 'price'>;

/**
 * 目標の利益率（千分率）以上になる最小の販売価格。上限内で届かなければ null。
 * 利益率は価格に対しておおむね増える（端数で小さく上下する）ので、二分探索のあと 1 円ずつ下へ確かめる。
 */
export function reversePriceByMargin(input: BaseInput & { targetPermille: number }, platform: PlatformConfig): number | null {
  const { targetPermille } = input;
  if (!Number.isInteger(targetPermille) || targetPermille >= 1000 || targetPermille < -1000) return null;
  const ok = (price: number) => {
    const r = calcResult({ ...input, price }, platform);
    return r !== null && r.profit * 1000 >= targetPermille * price;
  };
  if (!ok(MAX_PRICE)) return null;
  let lo = 1;
  let hi = MAX_PRICE;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (ok(mid)) hi = mid;
    else lo = mid + 1;
  }
  // 端数の上下で、二分探索の答えより少し下にも条件を満たす価格があることがある
  let p = lo;
  for (let i = 0; i < 2000 && p > 1 && ok(p - 1); i++) p--;
  return p;
}

/** 赤字にならない（利益 ≥ minProfit）最小の販売価格 */
export function breakEvenPrice(input: BaseInput, platform: PlatformConfig, minProfit = 0): number | null {
  const r: ReverseInput = { ...input, targetProfit: minProfit };
  return reversePrice(r, platform);
}

/** 価格を step 円単位で切り上げる（例: 1234 → 1240） */
export function roundUpTo(price: number, step: number): number {
  return Math.ceil(price / step) * step;
}

export type LadderRow = { price: number; cut: number; label: string; result: CalcResult; belowMin: boolean };

/**
 * 値下げの段階表。いまの価格から、よくある値下げ幅（円・%）で下げたときの利益。
 * 価格の高い順・重複なし。1 円未満になるものは除く。
 */
export function nesageLadder(current: number, input: BaseInput, platform: PlatformConfig): LadderRow[] {
  const steps: { price: number; label: string }[] = [{ price: current, label: 'いまの価格' }];
  for (const yen of [100, 200, 300, 500, 1000, 2000]) steps.push({ price: current - yen, label: `−${yen.toLocaleString('ja-JP')} 円` });
  for (const pct of [5, 10, 15, 20, 30]) steps.push({ price: Math.floor((current * (100 - pct)) / 100), label: `−${pct}%` });
  const seen = new Set<number>();
  const rows: LadderRow[] = [];
  for (const s of steps.sort((a, b) => b.price - a.price)) {
    if (s.price < 1 || seen.has(s.price)) continue;
    const result = calcResult({ ...input, price: s.price }, platform);
    if (!result) continue;
    seen.add(s.price);
    rows.push({ price: s.price, cut: current - s.price, label: s.label, result, belowMin: s.price < platform.minPrice });
  }
  return rows;
}
