import { RELIEF_BASE_SALES_LIMIT, RELIEF_THREE, RELIEF_TWO } from '../config/rules'
import { isIsoDate } from './text'

export interface ReliefInput {
  entity: 'individual' | 'corporation'
  periodStart: string
  periodEnd: string
  /** 適格請求書発行事業者の登録をしているか */
  registered: boolean
  /** 基準期間の課税売上高（円） */
  baseSales: number
  /** 特定期間の課税売上高が1,000万円を超え、納税義務が免除されない */
  specifiedPeriodOver: boolean
  /** 除外事由（課税期間の短縮、高額特定資産の仕入れ等）に1つでも当てはまる */
  excluded: boolean
  /** 売上税額（任意） */
  outputTax?: number
}

export interface ReliefResult {
  result: 'two' | 'three' | 'none'
  reasons: string[]
  notes: string[]
  payable?: number
}

const COMMON_NOTES = [
  'どちらも申告時に選べる特例で、事前の届出は不要です。',
  '簡易課税・一般課税との有利不利は判定しません。',
]

/** 2割特例・3割特例が使える可能性があるかを判定する（目安） */
export function judgeRelief(input: ReliefInput): ReliefResult {
  const { periodStart, periodEnd } = input
  if (!isIsoDate(periodStart) || !isIsoDate(periodEnd)) throw new Error('課税期間の日付が正しくありません')
  if (periodEnd < periodStart) throw new Error('課税期間の終了日が開始日より前です')
  const notes = [...COMMON_NOTES]
  const none = (...reasons: string[]): ReliefResult => ({ result: 'none', reasons, notes })

  if (!input.registered) return none('インボイス（適格請求書発行事業者）の登録をしていないため、対象外です。')
  if (!Number.isFinite(input.baseSales) || input.baseSales < 0) throw new Error('基準期間の課税売上高は0以上の数値で入力してください')
  if (input.baseSales > RELIEF_BASE_SALES_LIMIT) return none('基準期間の課税売上高が1,000万円を超えるため、対象外です。')
  if (input.specifiedPeriodOver) return none('特定期間の課税売上高等により納税義務が免除されないため、対象外です。')
  if (input.excluded) return none('除外事由に当てはまるため、使えない可能性があります。')

  const payable = (percent: number) =>
    input.outputTax !== undefined && Number.isFinite(input.outputTax) && input.outputTax >= 0
      ? Math.floor((Math.floor(input.outputTax) * percent) / 100)
      : undefined

  // 2割特例: 2023-10-01〜2026-09-30 の日を1日でも含む課税期間
  if (periodStart <= RELIEF_TWO.to && periodEnd >= RELIEF_TWO.from) {
    if (periodStart < RELIEF_TWO.from) {
      notes.push('課税期間が2023年10月1日をまたぐため、課税事業者選択届出書により2023年9月30日以前から課税事業者だった場合は使えません。')
    }
    return {
      result: 'two',
      reasons: ['課税期間に2023年10月1日〜2026年9月30日の日が含まれるため、2割特例の対象になり得ます。'],
      notes,
      payable: payable(RELIEF_TWO.percent),
    }
  }
  if (input.entity === 'corporation') {
    return none('法人は3割特例の対象外で、2割特例の期間（2026年9月30日まで）も過ぎています。')
  }
  if (periodStart >= RELIEF_THREE.from && periodEnd <= RELIEF_THREE.to) {
    return {
      result: 'three',
      reasons: ['個人事業者の令和9年分・令和10年分（2027年・2028年）にあたるため、3割特例の対象になり得ます。'],
      notes,
      payable: payable(RELIEF_THREE.percent),
    }
  }
  return none(
    periodStart < RELIEF_TWO.from
      ? 'インボイス制度の開始（2023年10月1日）より前の課税期間のため、対象外です。'
      : '2割特例・3割特例の適用期間外です。',
  )
}
