import { describe, expect, it } from 'vitest'
import { billedAmount, checkBizDoc, convertBizDoc, defaultValidUntil, emptyBizDoc, needsRevenueStamp, normalizeBizDoc, normalizeNumberInput, type BizDoc } from './bizdoc'
import { calcInvoiceTotals, emptyItem, type InvoiceItem } from './invoice'

const it_ = (unitPrice: string, rate: InvoiceItem['rate'] = 'standard', quantity = '1', description = '作業'): InvoiceItem => ({ ...emptyItem(), description, unitPrice, rate, quantity })
const doc = (kind: BizDoc['kind'], p: Partial<BizDoc> = {}): BizDoc => ({
  ...emptyBizDoc(kind),
  issuerName: '山田',
  buyerName: 'A社',
  issueDate: '2026-12-01',
  transactionDate: '2026-11-30',
  registrationNumber: 'T7000012050002',
  items: [it_('100000')],
  ...p,
})

describe('税率の混在・対象外・端数処理', () => {
  it('10%・8%・対象外を分けて計算', () => {
    const t = calcInvoiceTotals(doc('invoice', { items: [it_('10001'), it_('1001', 'reduced'), it_('1200', 'exempt', '2')] }))
    expect(t.byRate.map((r) => [r.percent, r.subtotal, r.tax])).toEqual([
      [10, 10001, 1000],
      [8, 1001, 80],
    ])
    expect(t.exemptTotal).toBe(2400)
    expect(t.subtotalExcluded).toBe(13402)
    expect(t.grandTotal).toBe(10001 + 1000 + 1001 + 80 + 2400)
  })
  it('端数処理（切り捨て・四捨五入・切り上げ）は税率ごとに1回', () => {
    const items = [it_('1005'), it_('1005')] // 2010 × 10% = 201
    expect(calcInvoiceTotals({ items, priceMode: 'excluded', rounding: 'floor' }).totalTax).toBe(201)
    const odd = [it_('1015')] // 101.5
    expect(calcInvoiceTotals({ items: odd, priceMode: 'excluded', rounding: 'floor' }).totalTax).toBe(101)
    expect(calcInvoiceTotals({ items: odd, priceMode: 'excluded', rounding: 'round' }).totalTax).toBe(102)
    expect(calcInvoiceTotals({ items: odd, priceMode: 'excluded', rounding: 'ceil' }).totalTax).toBe(102)
    // 税込 1100 → 100、8% 税込 1080 → 80
    const inc = calcInvoiceTotals({ items: [it_('1100'), it_('1080', 'reduced')], priceMode: 'included', rounding: 'floor' })
    expect(inc.byRate.map((r) => [r.totalExcluded, r.tax])).toEqual([
      [1000, 100],
      [1000, 80],
    ])
  })
  it('値引き（マイナスの明細）と小数の数量', () => {
    const t = calcInvoiceTotals(doc('invoice', { items: [it_('100000'), it_('-5000', 'standard', '1', '値引き'), it_('3333', 'standard', '1.5')] }))
    expect(t.byRate[0].subtotal).toBe(100000 - 5000 + 4999)
  })
  it('源泉徴収: 税抜が既定、税込も選べる。対象外の明細は含めない', () => {
    const base = doc('invoice', { items: [it_('100000'), it_('1000', 'exempt')], withholding: 'on' })
    const ex = calcInvoiceTotals(base)
    expect(ex.withholdingBaseAmount).toBe(100000)
    expect(ex.withholdingTax).toBe(10210)
    expect(ex.netPayable).toBe(110000 + 1000 - 10210)
    const inc = calcInvoiceTotals({ ...base, withholdingBase: 'included' })
    expect(inc.withholdingBaseAmount).toBe(110000)
    expect(inc.withholdingTax).toBe(11231)
  })
  it('100万円を超えると超えた部分は20.42%', () => {
    const t = calcInvoiceTotals(doc('invoice', { items: [it_('1500000')], withholding: 'on' }))
    expect(t.withholdingTax).toBe(102100 + 102100)
  })
  it('書面の金額: 請求書と見積書は源泉徴収後、納品書は税込合計', () => {
    expect(billedAmount(doc('invoice', { withholding: 'on' }))).toBe(110000 - 10210)
    expect(billedAmount(doc('quote', { withholding: 'on' }))).toBe(110000 - 10210)
    expect(billedAmount(doc('delivery', { withholding: 'on' }))).toBe(110000)
  })
})

describe('保存データの読み込み', () => {
  it('古い請求書の下書き（単位・税込基準などが無い）を補う', () => {
    const old = { issuerName: '山田', items: [{ description: 'x', quantity: '1', unitPrice: '100', rate: 'standard' }], template: 'simple', withholding: 'on' }
    const d = normalizeBizDoc(old, 'invoice')
    expect(d.items[0].unit).toBe('')
    expect(d.withholdingBase).toBe('excluded')
    expect(d.template).toBe('simple')
    expect(d.color).toBe('navy')
    expect(d.kind).toBe('invoice')
  })
  it('壊れた値は既定値に戻し、明細が無ければ1行', () => {
    const d = normalizeBizDoc({ template: 'unknown', items: 'x', issueDate: '2026/1/1', rounding: 'round' }, 'quote')
    expect(d.template).toBe('standard')
    expect(d.issueDate).toBe('')
    expect(d.rounding).toBe('round')
    expect(d.items).toHaveLength(1)
    expect(normalizeBizDoc(null, 'receipt').kind).toBe('receipt')
    expect(normalizeBizDoc({ items: [null, { rate: 'bad' }, { description: 'ok' }] }, 'invoice').items.map((i) => i.description)).toEqual(['', 'ok'])
  })
  it('数字の入力を整える', () => {
    expect(normalizeNumberInput('１２，３４５円')).toBe('12345')
    expect(normalizeNumberInput('¥ 1,000')).toBe('1000')
    expect(normalizeNumberInput('－５００')).toBe('-500')
  })
})

describe('書類ごとのチェック', () => {
  const sev = (d: BizDoc) => checkBizDoc(d).map((i) => `${i.severity}:${i.field ?? ''}`)
  it('請求書は適格請求書の記載事項', () => {
    expect(sev(doc('invoice')).filter((s) => s.startsWith('error'))).toEqual([])
    expect(sev(doc('invoice', { registrationNumber: '' }))).toContain('error:registrationNumber')
  })
  it('見積書: 宛先・有効期限', () => {
    expect(sev(doc('quote', { buyerName: '' }))).toContain('error:buyerName')
    expect(sev(doc('quote'))).toContain('warning:validUntil')
    expect(sev(doc('quote', { validUntil: '2026-11-01' }))).toContain('warning:validUntil')
    expect(sev(doc('quote', { validUntil: '2026-12-31' }))).not.toContain('warning:validUntil')
  })
  it('発注書: 納期', () => {
    expect(sev(doc('order'))).toContain('warning:deliveryDate')
    expect(sev(doc('order', { deliveryDate: '2026-12-20' }))).not.toContain('warning:deliveryDate')
  })
  it('領収書: 宛先は任意、但し書き・登録番号', () => {
    const r = sev(doc('receipt', { buyerName: '', registrationNumber: '' }))
    expect(r).not.toContain('error:buyerName')
    expect(r).toContain('warning:receiptFor')
    expect(r).toContain('info:registrationNumber')
    expect(sev(doc('receipt', { registrationNumber: 'T123' }))).toContain('error:registrationNumber')
  })
  it('明細なし・内容なし・発行者なし・日付なし', () => {
    const r = sev(doc('delivery', { issuerName: '', issueDate: '', items: [it_('100', 'standard', '1', '')] }))
    expect(r).toEqual(expect.arrayContaining(['error:issuerName', 'error:items.0.description', 'warning:issueDate']))
    expect(sev(doc('delivery', { items: [it_('', 'standard', '1', '')] }))).toContain('error:items')
    expect(sev(doc('delivery', { items: [it_('100', 'reduced')] }))).toContain('info:')
  })
  it('収入印紙: 紙の領収書で税抜5万円以上', () => {
    expect(needsRevenueStamp(doc('receipt', { items: [it_('50000')] }))).toBe(true)
    expect(needsRevenueStamp(doc('receipt', { items: [it_('49999')] }))).toBe(false)
    expect(needsRevenueStamp(doc('invoice', { items: [it_('50000')] }))).toBe(false)
  })
})

describe('書類の変換（見積→請求など）', () => {
  const ctx = { today: '2026-12-10', number: 'INV-202612-001' }
  it('見積→請求: 明細・宛先・発行者を引き継ぎ、日付と番号は新しく、支払期日を計算', () => {
    const q = doc('quote', { subject: 'ロゴ', validUntil: '2026-12-31', paymentTerms: 'end-1-end', notes: '備考', transactionDate: '' })
    const inv = convertBizDoc(q, 'invoice', ctx)
    expect(inv.kind).toBe('invoice')
    expect(inv.items).toEqual(q.items)
    expect(inv.items[0]).not.toBe(q.items[0])
    expect(inv.buyerName).toBe('A社')
    expect(inv.invoiceNumber).toBe('INV-202612-001')
    expect(inv.issueDate).toBe('2026-12-10')
    expect(inv.transactionDate).toBe('2026-12-10')
    expect(inv.validUntil).toBe('')
    expect(inv.paymentDueDate).toBe('2027-01-31')
    expect(inv.notes).toBe('備考')
  })
  it('発注→請求: 納期を取引日に', () => {
    const inv = convertBizDoc(doc('order', { deliveryDate: '2026-12-05' }), 'invoice', ctx)
    expect(inv.transactionDate).toBe('2026-12-05')
    expect(inv.paymentDueDate).toBe('')
  })
  it('納品→請求: 納品日を取引日に', () => {
    expect(convertBizDoc(doc('delivery', { issueDate: '2026-12-03' }), 'invoice', ctx).transactionDate).toBe('2026-12-03')
  })
  it('請求→領収: 但し書きと源泉徴収の注記', () => {
    const r = convertBizDoc(doc('invoice', { subject: 'ロゴ制作', withholding: 'on', paymentDueDate: '2026-12-31' }), 'receipt', ctx)
    expect(r.receiptFor).toBe('ロゴ制作として')
    expect(r.withholding).toBe('none')
    expect(r.paymentDueDate).toBe('')
    expect(r.notes).toContain('源泉徴収税額 10,210円')
    expect(convertBizDoc(doc('invoice'), 'receipt', ctx).receiptFor).toBe('作業として')
  })
  it('見積→発注・納品', () => {
    expect(convertBizDoc(doc('quote', { deliveryDate: '2027-01-01' }), 'order', ctx).deliveryDate).toBe('')
    expect(convertBizDoc(doc('quote', { transactionDate: '' }), 'delivery', ctx).transactionDate).toBe('2026-12-10')
  })
  it('有効期限の既定（30日後）', () => {
    expect(defaultValidUntil('2026-12-10')).toBe('2027-01-09')
    expect(defaultValidUntil('')).toBe('')
  })
})

import { withProfile } from './bizdoc'
describe('自分の情報を入れる', () => {
  it('空いている欄だけ埋める', () => {
    const d = withProfile({ ...emptyBizDoc('invoice'), issuerName: '手入力' }, { name: '台帳', registrationNumber: 'T1', address: '住所', bankInfo: '口座' })
    expect([d.issuerName, d.registrationNumber, d.issuerAddress, d.bankInfo]).toEqual(['手入力', 'T1', '住所', '口座'])
  })
})
