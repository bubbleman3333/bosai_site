import {
  INVOICE_START,
  TAX_RATES,
  TRANSITIONAL_PERIODS,
  type TaxRateKey,
  type TransitionalPeriod,
} from '../config/rules'
import { isIsoDate } from './text'

export type TransitionalPhase =
  | 'before-invoice' // インボイス制度開始前（区分記載請求書等保存方式）
  | 'transitional' // 経過措置の期間内
  | 'after' // 経過措置終了後（控除不可）

export interface TransitionalInput {
  /** 取引日（課税仕入れを行った日）YYYY-MM-DD */
  date: string
  /** 免税事業者等に支払った金額（税込） */
  amount: number
  rate: TaxRateKey
}

export interface TransitionalResult {
  phase: TransitionalPhase
  period?: TransitionalPeriod
  /** 控除割合（%）。before-invoice は 100、after は 0 */
  percent: number
  /** 仕入税額相当額（国税＋地方税） = 税込額 × 税率/(100+税率) */
  fullTax: number
  /** 控除できる額（国税＋地方税） */
  deductible: number
  /** 控除できない額（国税＋地方税） */
  nonDeductible: number
  /** 控除できる額のうち国税（消費税）分 = 税込額 × 国税率/(100+税率) × 割合 */
  deductibleNational: number
}

export function findTransitionalPeriod(
  date: string,
  periods: TransitionalPeriod[] = TRANSITIONAL_PERIODS,
): TransitionalPeriod | undefined {
  // YYYY-MM-DD は文字列比較で日付の大小と一致する
  return periods.find((p) => p.from <= date && date <= p.to)
}

/**
 * 免税事業者等からの課税仕入れについて、経過措置で控除できる額を計算する。
 * 1円未満は切り捨てて表示用の整数にする（実際の端数処理は申告時の積上げ・割戻し計算による）。
 */
export function calcTransitional(
  input: TransitionalInput,
  periods: TransitionalPeriod[] = TRANSITIONAL_PERIODS,
): TransitionalResult {
  if (!isIsoDate(input.date)) throw new Error('取引日が正しい日付ではありません')
  if (!Number.isFinite(input.amount) || input.amount < 0) throw new Error('金額は0以上の数値で入力してください')
  const r = TAX_RATES[input.rate]
  const fullTaxExact = (input.amount * r.percent) / (100 + r.percent)
  const nationalExact = (input.amount * r.nationalPercent) / (100 + r.percent)

  let phase: TransitionalPhase
  let percent: number
  const period = findTransitionalPeriod(input.date, periods)
  if (input.date < INVOICE_START) {
    phase = 'before-invoice'
    percent = 100
  } else if (period) {
    phase = 'transitional'
    percent = period.percent
  } else {
    phase = 'after'
    percent = 0
  }

  const fullTax = Math.floor(fullTaxExact)
  const deductible = Math.floor((fullTaxExact * percent) / 100)
  return {
    phase,
    period,
    percent,
    fullTax,
    deductible,
    nonDeductible: fullTax - deductible,
    deductibleNational: Math.floor((nationalExact * percent) / 100),
  }
}
