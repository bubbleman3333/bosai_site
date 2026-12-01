import {
  INVOICE_START,
  TAX_RATES,
  TRANSITIONAL_PERIODS,
  type TaxRateKey,
  type TransitionalPeriod,
} from '../config/rules'
import { isIsoDate, roundYen } from './text'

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
  // 整数の分子・分母で計算し、最後に誤差を吸収して切り捨てる（7.8 などの小数を掛けない）
  const denom = 100 + r.percent // 110 または 108
  const national100 = Math.round(r.nationalPercent * 100) // 780 または 624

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

  const fullTax = roundYen((input.amount * r.percent) / denom, 'floor')
  const deductible = roundYen((input.amount * r.percent * percent) / (denom * 100), 'floor')
  const deductibleNational = roundYen((input.amount * national100 * percent) / (denom * 100 * 100), 'floor')
  return {
    phase,
    period,
    percent,
    fullTax,
    deductible,
    nonDeductible: fullTax - deductible,
    deductibleNational,
  }
}
