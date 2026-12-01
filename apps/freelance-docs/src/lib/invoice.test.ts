import { describe, expect, it } from 'vitest'
import {
  calcInvoiceTotals,
  checkInvoice,
  emptyInvoice,
  lineAmount,
  roundYen,
  type InvoiceInput,
  type InvoiceItem,
} from './invoice'

const item = (unitPrice: string, quantity = '1', rate: InvoiceItem['rate'] = 'standard', description = '作業'): InvoiceItem => ({
  description,
  quantity,
  unit: '',
  unitPrice,
  rate,
})

describe('calcInvoiceTotals', () => {
  it('T-I1 税抜・2税率', () => {
    const t = calcInvoiceTotals({ priceMode: 'excluded', rounding: 'floor', items: [item('1000', '3'), item('500', '2', 'reduced')] })
    expect(t.byRate).toEqual([
      { rate: 'standard', percent: 10, subtotal: 3000, tax: 300, totalIncluded: 3300, totalExcluded: 3000 },
      { rate: 'reduced', percent: 8, subtotal: 1000, tax: 80, totalIncluded: 1080, totalExcluded: 1000 },
    ])
    expect(t.grandTotal).toBe(4380)
    expect(t.totalTax).toBe(380)
  })
  it('T-I2 税率ごとに1回だけ端数処理する', () => {
    const items = [item('15'), item('15'), item('15')]
    expect(calcInvoiceTotals({ priceMode: 'excluded', rounding: 'floor', items }).totalTax).toBe(4)
    expect(calcInvoiceTotals({ priceMode: 'excluded', rounding: 'round', items }).totalTax).toBe(5)
    expect(calcInvoiceTotals({ priceMode: 'excluded', rounding: 'ceil', items }).totalTax).toBe(5)
  })
  it('T-I3 税込・標準', () =>
    expect(calcInvoiceTotals({ priceMode: 'included', rounding: 'floor', items: [item('1100')] }).byRate[0]).toMatchObject({
      tax: 100,
      totalExcluded: 1000,
      totalIncluded: 1100,
    }))
  it('T-I4 税込・軽減', () =>
    expect(calcInvoiceTotals({ priceMode: 'included', rounding: 'floor', items: [item('1080', '1', 'reduced')] }).byRate[0]).toMatchObject({
      tax: 80,
      totalExcluded: 1000,
    }))
  it('T-I5 税込の端数処理', () => {
    const items = [item('1000')]
    expect(calcInvoiceTotals({ priceMode: 'included', rounding: 'floor', items }).byRate[0]).toMatchObject({ tax: 90, totalExcluded: 910 })
    expect(calcInvoiceTotals({ priceMode: 'included', rounding: 'round', items }).byRate[0]).toMatchObject({ tax: 91, totalExcluded: 909 })
    expect(calcInvoiceTotals({ priceMode: 'included', rounding: 'ceil', items }).byRate[0]).toMatchObject({ tax: 91 })
  })
  it('T-I6 小数の数量とカンマ', () => expect(lineAmount(item('1,000', '1.5'))).toBe(1500))
  it('T-I7 軽減だけ', () =>
    expect(calcInvoiceTotals({ priceMode: 'excluded', rounding: 'floor', items: [item('100', '1', 'reduced')] }).byRate.map((r) => r.rate)).toEqual([
      'reduced',
    ]))
  it('T-I8 明細なし', () => {
    const t = calcInvoiceTotals({ priceMode: 'excluded', rounding: 'floor', items: [] })
    expect(t.byRate).toEqual([])
    expect(t.grandTotal).toBe(0)
  })
  it('T-I16 roundYen の誤差吸収', () => expect(roundYen(99.9999999, 'floor')).toBe(100))
})

const valid = (): InvoiceInput => ({
  ...emptyInvoice(),
  issuerName: '山田デザイン 山田花子',
  registrationNumber: 'T7000012050002',
  buyerName: '株式会社サンプル',
  issueDate: '2026-11-30',
  transactionDate: '2026-11-20',
  items: [item('100000', '1', 'standard', 'ロゴデザイン一式')],
})
const fields = (inv: InvoiceInput, sev: string) => checkInvoice(inv).filter((i) => i.severity === sev).map((i) => i.field)

describe('checkInvoice', () => {
  it('T-I9 空の請求書', () => {
    const errs = fields(emptyInvoice(), 'error')
    for (const f of ['issuerName', 'registrationNumber', 'transactionDate', 'items', 'buyerName']) expect(errs).toContain(f)
  })
  it('T-I10 正しい請求書', () => {
    expect(fields(valid(), 'error')).toEqual([])
    expect(fields(valid(), 'warning')).toEqual([])
  })
  it('T-I11 チェックデジット不一致は警告', () => {
    const inv = { ...valid(), registrationNumber: 'T1234567890123' }
    expect(fields(inv, 'error')).toEqual([])
    expect(fields(inv, 'warning')).toEqual(['registrationNumber'])
  })
  it('T-I12 形式違いはエラー', () => expect(fields({ ...valid(), registrationNumber: '1234' }, 'error')).toContain('registrationNumber'))
  it('T-I13 明細の片方だけ入力', () => {
    expect(fields({ ...valid(), items: [item('', '1', 'standard', 'デザイン')] }, 'error')).toContain('items.0.unitPrice')
    expect(fields({ ...valid(), items: [item('5000', '1', 'standard', '')] }, 'error')).toContain('items.0.description')
  })
  it('T-I14 請求日が取引日より前', () =>
    expect(fields({ ...valid(), issueDate: '2026-11-01', transactionDate: '2026-11-30' }, 'warning')).toContain('issueDate'))
  it('T-I15 軽減税率の注記', () => {
    const inv = { ...valid(), items: [item('1000', '1', 'reduced', 'お菓子')] }
    expect(checkInvoice(inv).some((i) => i.severity === 'info' && i.message.includes('※は軽減税率対象'))).toBe(true)
  })
})
