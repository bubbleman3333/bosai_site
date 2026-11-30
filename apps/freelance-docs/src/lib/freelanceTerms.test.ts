import { describe, expect, it } from 'vitest'
import { checkTerms, emptyTerms, termsSchema, type TermsInput } from './freelanceTerms'

const valid = (over: Partial<TermsInput> = {}): TermsInput => ({
  ...emptyTerms(),
  clientName: '株式会社サンプル',
  freelancerName: '山田デザイン',
  commissionDate: '2026-11-01',
  content: 'ロゴデザイン一式',
  deliveryDate: '2026-11-20',
  deliveryPlace: 'メール納品（design@example.com）',
  rewardAmount: '100,000',
  rewardTaxIncluded: 'excluded',
  paymentDueDate: '2026-12-25',
  paymentMethod: 'transfer',
  ...over,
})
const by = (t: TermsInput, sev: string) => checkTerms(t).filter((i) => i.severity === sev)
const fields = (t: TermsInput, sev: string) => by(t, sev).map((i) => i.field)

describe('checkTerms', () => {
  it('T-T1 空の明示書', () => {
    const errs = fields(emptyTerms(), 'error')
    expect(errs.sort()).toEqual(
      ['clientName', 'freelancerName', 'commissionDate', 'content', 'deliveryDate', 'rewardAmount', 'paymentDueDate'].sort(),
    )
    expect(fields(emptyTerms(), 'warning')).toContain('deliveryPlace')
  })
  it('T-T2 正しい明示書', () => {
    expect(by(valid(), 'error')).toEqual([])
    expect(by(valid(), 'warning')).toEqual([])
  })
  it('T-T3 検査ありで期日なし', () => expect(fields(valid({ hasInspection: true }), 'error')).toContain('inspectionDate'))
  it('T-T4 算定方法だけでもよい', () =>
    expect(by(valid({ rewardAmount: '', rewardFormula: '時給3,000円×実働時間' }), 'error')).toEqual([]))
  it('T-T5 受領日を算入して60日目はセーフ', () =>
    expect(by(valid({ receivedDate: '2026-11-01', paymentDueDate: '2026-12-30' }), 'warning')).toEqual([]))
  it('T-T6 61日目は警告', () => {
    const w = by(valid({ receivedDate: '2026-11-01', paymentDueDate: '2026-12-31' }), 'warning')
    expect(w.map((i) => i.field)).toEqual(['paymentDueDate'])
    expect(w[0].message).toContain('60日')
  })
  const resub = (over: Partial<TermsInput> = {}) =>
    valid({
      isResubcontract: true,
      originalClientName: '株式会社元請',
      originalPaymentDueDate: '2026-12-10',
      receivedDate: '2026-10-01',
      paymentDueDate: '2027-01-08',
      ...over,
    })
  it('T-T7 再委託特例は元委託支払期日から30日目までセーフ', () => expect(by(resub(), 'warning')).toEqual([]))
  it('T-T8 再委託特例で31日目は警告', () => {
    const w = by(resub({ paymentDueDate: '2027-01-09' }), 'warning')
    expect(w.map((i) => i.field)).toEqual(['paymentDueDate'])
    expect(w[0].message).toContain('30日')
  })
  it('T-T9 再委託特例の必須事項', () => {
    const e = fields(valid({ isResubcontract: true }), 'error')
    expect(e).toContain('originalClientName')
    expect(e).toContain('originalPaymentDueDate')
  })
  it('T-T10 手形', () => {
    const e = by(valid({ paymentMethod: 'note' }), 'error')
    expect(e.map((i) => i.field)).toEqual(['paymentMethodDetail'])
    expect(e[0].message).toContain('満期')
  })
  it('T-T11 資金移動業者', () => {
    const e = by(valid({ paymentMethod: 'digital' }), 'error')
    expect(e.map((i) => i.field)).toEqual(['paymentMethodDetail'])
    expect(e[0].message).toContain('資金移動業者')
  })
  it('T-T12 未定事項', () => {
    const t = valid({ content: '', unfixed: ['content'] })
    const e = fields(t, 'error')
    expect(e).not.toContain('content')
    expect(e).toContain('unfixedReason')
    expect(e).toContain('unfixedPlannedDate')
    expect(by(t, 'info')).toHaveLength(1)
  })
  it('T-T13 未定事項の理由と予定期日あり', () =>
    expect(by(valid({ content: '', unfixed: ['content'], unfixedReason: '先方の仕様が未確定', unfixedPlannedDate: '2026-11-10' }), 'error')).toEqual([]))
  it('T-T14 期日が委託日より前', () =>
    expect(fields(valid({ commissionDate: '2026-11-10', deliveryDate: '2026-11-01' }), 'warning')).toContain('deliveryDate'))
  it('T-T15 支払期日が給付の期日より前', () => {
    const w = by(valid({ deliveryDate: '2026-11-20', paymentDueDate: '2026-11-10' }), 'warning')
    expect(w.some((i) => i.message.includes('支払期日が') && i.message.includes('より前'))).toBe(true)
  })
  it('T-T16 期間の終了日から数える', () => {
    const base = { deliveryDate: '2026-11-01', deliveryDateEnd: '2026-11-30' }
    expect(by(valid({ ...base, paymentDueDate: '2027-01-28' }), 'warning')).toEqual([])
    expect(fields(valid({ ...base, paymentDueDate: '2027-01-29' }), 'warning')).toContain('paymentDueDate')
  })
  it('T-T17 日付の形式', () => expect(termsSchema.safeParse(valid({ commissionDate: '2026/11/01' })).success).toBe(false))
  it('T-T18 経費の総額', () =>
    expect(by(valid({ expenses: '交通費は実費精算' }), 'info').some((i) => i.message.includes('総額'))).toBe(true))
})

describe('checkTerms の補足', () => {
  it('期間の前後・検査日の前後・内税の注意', () => {
    const t = valid({
      deliveryDate: '2026-11-20',
      deliveryDateEnd: '2026-11-10',
      hasInspection: true,
      inspectionDate: '2026-11-05',
      rewardTaxIncluded: 'included',
    })
    const issues = checkTerms(t)
    expect(issues.some((i) => i.field === 'deliveryDateEnd')).toBe(true)
    expect(issues.some((i) => i.field === 'inspectionDate' && i.severity === 'warning')).toBe(true)
    expect(issues.some((i) => i.severity === 'info' && i.message.includes('内税'))).toBe(true)
  })
  it('未定にした場所は警告しない', () => {
    expect(checkTerms(valid({ deliveryPlace: '', unfixed: ['deliveryPlace'], unfixedReason: 'x', unfixedPlannedDate: '2026-11-10' })).filter((i) => i.field === 'deliveryPlace')).toEqual([])
  })
  it('受領日の記載があれば受領日から数える', () => {
    const w = checkTerms(valid({ receivedDate: '2026-12-01', paymentDueDate: '2026-11-30' })).filter((i) => i.severity === 'warning')
    expect(w[0].message).toContain('受領日')
  })
})
