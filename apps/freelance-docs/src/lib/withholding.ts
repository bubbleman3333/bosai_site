import { WITHHOLDING } from '../config/rules'

/**
 * 報酬・料金等の源泉徴収税額（所得税及び復興特別所得税）。
 * 100万円以下の部分は 10.21%、超える部分は 20.42%。1円未満切り捨て。
 * 小数を掛けず、万分率の整数で計算する。
 */
export function calcWithholding(base: number): number {
  if (!Number.isFinite(base) || base < 0) throw new Error('源泉徴収の対象額は0以上の数値で指定してください')
  const b = Math.floor(base)
  const { thresholdYen, lowRatePerTenThousand, highRatePerTenThousand, baseTaxAtThreshold } = WITHHOLDING
  if (b <= thresholdYen) return Math.floor((b * lowRatePerTenThousand) / 10_000)
  return Math.floor(((b - thresholdYen) * highRatePerTenThousand) / 10_000) + baseTaxAtThreshold
}

export interface WithholdingBreakdown {
  /** 100万円以下の部分 */
  lowBase: number
  /** 100万円を超える部分 */
  highBase: number
  total: number
}

/** 源泉徴収税額の内訳（100万円以下の部分と、超える部分）。合計は calcWithholding と同じ */
export function withholdingBreakdown(base: number): WithholdingBreakdown {
  const b = Math.floor(Math.max(0, base))
  const { thresholdYen } = WITHHOLDING
  return { lowBase: Math.min(b, thresholdYen), highBase: Math.max(0, b - thresholdYen), total: calcWithholding(b) }
}

/**
 * 手取り（源泉徴収後の額）から、源泉徴収前の額を逆算する。
 * 「額面 ＋ 消費税（taxPercent%・切り捨て） − 源泉徴収税額（額面に対して） ≧ 手取り」となる最小の額面を返す
 * （1円単位の切り捨てのため、ちょうどにならないことがある）。
 */
export function grossFromNet(net: number, taxPercent = 0): { gross: number; tax: number; net: number } {
  if (!Number.isFinite(net) || net < 0) throw new Error('手取り額は0以上の数値で指定してください')
  const n = Math.ceil(net)
  const f = (g: number) => g + Math.floor((g * taxPercent) / 100) - calcWithholding(g)
  // f は単調に増える（1円増やすと源泉徴収税額は高々1円しか増えない）ので二分探索できる
  let lo = 0
  let hi = Math.max(1, n * 2)
  while (f(hi) < n) hi *= 2
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2)
    if (f(mid) >= n) hi = mid
    else lo = mid + 1
  }
  return { gross: lo, tax: calcWithholding(lo), net: f(lo) }
}
