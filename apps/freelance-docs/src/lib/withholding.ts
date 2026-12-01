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
