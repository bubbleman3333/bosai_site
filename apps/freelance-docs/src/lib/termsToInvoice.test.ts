import { describe, expect, it } from 'vitest'
import { validTerms } from '../test/fixtures'
import { checkInvoice } from './invoice'
import { termsToInvoice } from './termsToInvoice'

describe('termsToInvoice', () => {
  it('T-C1 基準データ', () => {
    const inv = termsToInvoice(validTerms())
    expect(inv).toMatchObject({
      issuerName: '山田デザイン',
      buyerName: '株式会社サンプル',
      transactionDate: '2026-11-20',
      paymentDueDate: '2026-12-25',
      priceMode: 'excluded',
    })
    expect(inv.items).toEqual([{ description: 'ロゴデザイン一式', quantity: '1', unit: '', unitPrice: '100000', rate: 'standard' }])
  })
  it('T-C2 受領日を優先', () => expect(termsToInvoice(validTerms({ receivedDate: '2026-11-22' })).transactionDate).toBe('2026-11-22'))
  it('T-C3 期間', () =>
    expect(termsToInvoice(validTerms({ deliveryDate: '2026-11-01', deliveryDateEnd: '2026-11-30' }))).toMatchObject({
      transactionDate: '2026-11-01',
      transactionDateEnd: '2026-11-30',
    }))
  it('T-C4 金額なし', () => {
    const inv = termsToInvoice(validTerms({ rewardAmount: '', rewardFormula: '時給3,000円' }))
    expect(inv.items[0].unitPrice).toBe('')
    expect(checkInvoice(inv).some((i) => i.severity === 'error' && i.field === 'items.0.unitPrice')).toBe(true)
  })
  it('T-C5 1行目の先頭60字', () => {
    const line1 = 'あ'.repeat(80)
    expect(termsToInvoice(validTerms({ content: `${line1}\n2行目` })).items[0].description).toBe('あ'.repeat(60))
  })
  it('T-C6 内税', () => expect(termsToInvoice(validTerms({ rewardTaxIncluded: 'included' })).priceMode).toBe('included'))
  it('T-C7 自分の情報で補う', () =>
    expect(
      termsToInvoice(validTerms(), { name: 'x', registrationNumber: 'T7000012050002', address: '東京都', bankInfo: '〇〇銀行' }),
    ).toMatchObject({ registrationNumber: 'T7000012050002', issuerAddress: '東京都', bankInfo: '〇〇銀行' }))
  it('T-C8 足りないのは登録番号だけ', () => {
    const errs = checkInvoice(termsToInvoice(validTerms())).filter((i) => i.severity === 'error')
    expect(errs.map((i) => i.field)).toEqual(['registrationNumber'])
  })
})
