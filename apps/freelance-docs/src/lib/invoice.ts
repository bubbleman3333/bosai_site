import { z } from 'zod'
import { TAX_RATES, type TaxRateKey } from '../config/rules'
import type { Issue } from './issues'
import { checkRegistrationNumber } from './registrationNumber'
import { isIsoDate } from './text'

export const ROUNDING = { floor: '切り捨て', round: '四捨五入', ceil: '切り上げ' } as const
export type Rounding = keyof typeof ROUNDING

const optionalDate = z
  .string()
  .refine((s) => s === '' || isIsoDate(s), { message: '日付の形式が正しくありません' })
const numStr = z
  .string()
  .refine((s) => s === '' || /^-?\d+(\.\d+)?$/.test(s.replace(/,/g, '')), { message: '半角数字で入力してください' })

export const invoiceItemSchema = z.object({
  description: z.string(),
  quantity: numStr,
  unitPrice: numStr,
  rate: z.enum(['standard', 'reduced']),
})

export const invoiceSchema = z.object({
  issuerName: z.string(),
  registrationNumber: z.string(),
  issuerAddress: z.string(),
  buyerName: z.string(),
  invoiceNumber: z.string(),
  issueDate: optionalDate,
  transactionDate: optionalDate,
  transactionDateEnd: optionalDate,
  paymentDueDate: optionalDate,
  bankInfo: z.string(),
  priceMode: z.enum(['excluded', 'included']),
  rounding: z.enum(['floor', 'round', 'ceil']),
  items: z.array(invoiceItemSchema),
  notes: z.string(),
})

export type InvoiceInput = z.infer<typeof invoiceSchema>
export type InvoiceItem = z.infer<typeof invoiceItemSchema>

export const emptyItem = (): InvoiceItem => ({ description: '', quantity: '1', unitPrice: '', rate: 'standard' })

export const emptyInvoice = (): InvoiceInput => ({
  issuerName: '',
  registrationNumber: '',
  issuerAddress: '',
  buyerName: '',
  invoiceNumber: '',
  issueDate: '',
  transactionDate: '',
  transactionDateEnd: '',
  paymentDueDate: '',
  bankInfo: '',
  priceMode: 'excluded',
  rounding: 'floor',
  items: [emptyItem()],
  notes: '',
})

const toNum = (s: string) => {
  const n = Number((s ?? '').replace(/,/g, ''))
  return Number.isFinite(n) ? n : 0
}

/** 明細の金額（1円未満は切り捨て） */
export const lineAmount = (it: InvoiceItem) => Math.floor(toNum(it.quantity) * toNum(it.unitPrice))

export function roundYen(x: number, mode: Rounding): number {
  // 浮動小数の誤差（例: 1100*10/110 = 99.99999…）を吸収してから丸める
  const v = Math.round(x * 1e6) / 1e6
  if (mode === 'floor') return Math.floor(v)
  if (mode === 'ceil') return Math.ceil(v)
  return Math.round(v)
}

export interface RateSummary {
  rate: TaxRateKey
  percent: number
  /** 税率ごとの対価の合計（priceMode に応じて税抜または税込） */
  subtotal: number
  /** 税率ごとの消費税額等（1つの請求書につき税率ごとに1回だけ端数処理） */
  tax: number
  /** 税込合計 */
  totalIncluded: number
  /** 税抜合計 */
  totalExcluded: number
}

export interface InvoiceTotals {
  byRate: RateSummary[]
  grandTotal: number
  totalTax: number
}

/**
 * 税率ごとに合計し、消費税額等を計算する。
 * 適格請求書の端数処理は「一の適格請求書につき、税率ごとに1回」（品目ごとの端数処理の合計は不可）。
 */
export function calcInvoiceTotals(inv: Pick<InvoiceInput, 'items' | 'priceMode' | 'rounding'>): InvoiceTotals {
  const byRate: RateSummary[] = []
  for (const key of ['standard', 'reduced'] as TaxRateKey[]) {
    const lines = inv.items.filter((i) => i.rate === key)
    if (lines.length === 0) continue
    const pct = TAX_RATES[key].percent
    const subtotal = lines.reduce((s, it) => s + lineAmount(it), 0)
    let tax: number
    let totalIncluded: number
    let totalExcluded: number
    if (inv.priceMode === 'excluded') {
      tax = roundYen((subtotal * pct) / 100, inv.rounding)
      totalExcluded = subtotal
      totalIncluded = subtotal + tax
    } else {
      tax = roundYen((subtotal * pct) / (100 + pct), inv.rounding)
      totalIncluded = subtotal
      totalExcluded = subtotal - tax
    }
    byRate.push({ rate: key, percent: pct, subtotal, tax, totalIncluded, totalExcluded })
  }
  return {
    byRate,
    grandTotal: byRate.reduce((s, r) => s + r.totalIncluded, 0),
    totalTax: byRate.reduce((s, r) => s + r.tax, 0),
  }
}

const blank = (s: string | undefined) => !s || s.trim() === ''

/**
 * 適格請求書の記載事項（消費税法57条の4第1項）を満たしているか判定する。
 * 4号（税率ごとの合計と適用税率）・5号（税率ごとの消費税額等）・3号の軽減税率の旨は
 * このツールが自動で記載するので、入力側では明細の有無と内容を確かめる。
 */
export function checkInvoice(inv: InvoiceInput): Issue[] {
  const issues: Issue[] = []
  const req = (field: string, ok: boolean, msg: string) => {
    if (!ok) issues.push({ field, severity: 'error', message: msg })
  }
  // 1号 発行事業者の氏名又は名称及び登録番号
  req('issuerName', !blank(inv.issuerName), '「発行事業者の氏名または名称」が未記入です（記載事項1）。')
  const reg = checkRegistrationNumber(inv.registrationNumber)
  if (reg.status === 'empty') req('registrationNumber', false, '「登録番号」が未記入です（記載事項1）。登録番号がない請求書は適格請求書になりません。')
  else if (reg.status === 'bad-format') req('registrationNumber', false, `登録番号：${reg.message}`)
  else if (reg.status === 'checkdigit-ng') issues.push({ field: 'registrationNumber', severity: 'warning', message: `登録番号：${reg.message}` })
  // 2号 取引年月日
  req('transactionDate', !blank(inv.transactionDate), '「取引年月日」が未記入です（記載事項2）。月まとめの請求なら期間を入力してください。')
  // 3号 取引内容
  const filled = inv.items.filter((i) => !blank(i.description) || !blank(i.unitPrice))
  req('items', filled.length > 0, '明細が1件もありません（記載事項3）。')
  inv.items.forEach((it, idx) => {
    if (blank(it.description) && !blank(it.unitPrice)) {
      req(`items.${idx}.description`, false, `明細${idx + 1}行目の「取引内容」が未記入です（記載事項3）。`)
    }
    if (!blank(it.description) && blank(it.unitPrice)) {
      req(`items.${idx}.unitPrice`, false, `明細${idx + 1}行目の「単価」が未記入です（記載事項4）。`)
    }
  })
  // 6号 交付を受ける事業者の氏名又は名称
  req('buyerName', !blank(inv.buyerName), '「宛先（交付を受ける事業者の氏名または名称）」が未記入です（記載事項6）。')

  if (!blank(inv.issueDate) && !blank(inv.transactionDate) && inv.issueDate < inv.transactionDate) {
    issues.push({ field: 'issueDate', severity: 'warning', message: '請求日が取引年月日より前になっています。' })
  }
  if (!blank(inv.transactionDateEnd) && !blank(inv.transactionDate) && inv.transactionDateEnd < inv.transactionDate) {
    issues.push({ field: 'transactionDateEnd', severity: 'warning', message: '取引期間の終わりが始まりより前です。' })
  }
  if (inv.items.some((i) => i.rate === 'reduced')) {
    issues.push({ severity: 'info', message: '軽減税率の明細には「※」を付け、「※は軽減税率対象」と自動で表記します（記載事項3）。' })
  }
  return issues
}
