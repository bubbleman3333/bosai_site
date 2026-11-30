import { TRANSITIONAL_CAPS, type TaxRateKey } from '../config/rules'
import { isIsoDate } from './text'
import { calcTransitional } from './transitional'

export interface YearRowInput {
  date: string
  /** 税込金額 */
  amount: number
  rate: TaxRateKey
}

export interface YearRowResult extends YearRowInput {
  /** 入力時の行番号（0始まり） */
  index: number
  inPeriod: boolean
  /** 経過措置の対象になる部分（税込） */
  eligible: number
  /** 上限を超えて対象外になる部分（税込） */
  excluded: number
  percent: number
  deductible: number
}

export interface YearResult {
  /** 上限額（円）。null は上限なし */
  cap: number | null
  /** 日付順に並べた行 */
  rows: YearRowResult[]
  totals: { amount: number; eligible: number; excluded: number; deductible: number }
  warnings: string[]
}

/** 課税期間の開始日から年間上限を決める（問113 注） */
export function capForPeriod(periodStart: string): number | null {
  const c = TRANSITIONAL_CAPS.find((c) => c.from <= periodStart && (!c.to || periodStart <= c.to))
  return c ? c.capYen : null
}

/**
 * 同じ相手からの1課税期間の仕入れをまとめて計算する。
 * 日付順に税込金額を累計し、上限を超えた部分は対象外。対象部分にその行の取引日の割合を掛ける。
 */
export function calcTransitionalYear(input: { periodStart: string; periodEnd: string; rows: YearRowInput[] }): YearResult {
  const { periodStart, periodEnd } = input
  if (!isIsoDate(periodStart) || !isIsoDate(periodEnd)) throw new Error('課税期間の日付が正しくありません')
  if (periodEnd < periodStart) throw new Error('課税期間の終了日が開始日より前です')
  const cap = capForPeriod(periodStart)
  const warnings: string[] = []
  const sorted = input.rows
    .map((r, index) => ({ ...r, index }))
    .sort((a, b) => (a.date === b.date ? a.index - b.index : a.date < b.date ? -1 : 1))

  let cumulative = 0
  const rows: YearRowResult[] = sorted.map((r) => {
    const base = { ...r, inPeriod: false, eligible: 0, excluded: 0, percent: 0, deductible: 0 }
    if (!isIsoDate(r.date) || !Number.isFinite(r.amount) || r.amount < 0) {
      warnings.push(`${r.index + 1}行目: 日付または金額が正しくないため計算に含めていません。`)
      return base
    }
    if (r.date < periodStart || r.date > periodEnd) {
      warnings.push(`${r.index + 1}行目（${r.date}）は課税期間の外にあるため計算に含めていません。`)
      return base
    }
    const amount = Math.floor(r.amount)
    const remaining = cap === null ? amount : Math.max(0, cap - cumulative)
    const eligible = Math.min(amount, remaining)
    cumulative += amount
    const c = calcTransitional({ date: r.date, amount: eligible, rate: r.rate })
    return { ...base, inPeriod: true, eligible, excluded: amount - eligible, percent: c.percent, deductible: c.deductible }
  })

  const inRows = rows.filter((r) => r.inPeriod)
  return {
    cap,
    rows,
    totals: {
      amount: inRows.reduce((s, r) => s + Math.floor(r.amount), 0),
      eligible: inRows.reduce((s, r) => s + r.eligible, 0),
      excluded: inRows.reduce((s, r) => s + r.excluded, 0),
      deductible: inRows.reduce((s, r) => s + r.deductible, 0),
    },
    warnings,
  }
}

export function transitionalYearToCsvRows(res: YearResult): string[][] {
  const out: string[][] = [['取引日', '税込金額', '税率', '対象額', '上限超過で対象外', '控除割合', '控除できる額']]
  for (const r of res.rows) {
    out.push([
      r.date,
      String(Math.floor(r.amount)),
      r.rate === 'reduced' ? '8%' : '10%',
      r.inPeriod ? String(r.eligible) : '期間外',
      r.inPeriod ? String(r.excluded) : '',
      r.inPeriod ? `${r.percent}%` : '',
      r.inPeriod ? String(r.deductible) : '',
    ])
  }
  out.push(['合計', String(res.totals.amount), '', String(res.totals.eligible), String(res.totals.excluded), '', String(res.totals.deductible)])
  return out
}
