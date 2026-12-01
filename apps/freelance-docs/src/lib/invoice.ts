import { z } from 'zod'
import { TAX_RATES, type TaxRateKey } from '../config/rules'
import type { Issue } from './issues'
import { checkRegistrationNumber } from './registrationNumber'
import { calcWithholding } from './withholding'
import { isIsoDate, roundYen, type Rounding } from './text'

export { roundYen, type Rounding }

export const ROUNDING: Record<Rounding, string> = { floor: '切り捨て', round: '四捨五入', ceil: '切り上げ' }

const optionalDate = z
  .string()
  .refine((s) => s === '' || isIsoDate(s), { message: '日付の形式が正しくありません' })
const numStr = z
  .string()
  .refine((s) => s === '' || /^-?\d+(\.\d+)?$/.test(s.replace(/,/g, '')), { message: '半角数字で入力してください' })

/** 明細の税区分。exempt は消費税の対象外（立替金・非課税など。税額を計算しない） */
export const ITEM_RATES = ['standard', 'reduced', 'exempt'] as const
export type ItemRate = (typeof ITEM_RATES)[number]
export const ITEM_RATE_LABEL: Record<ItemRate, string> = { standard: '10%', reduced: '8%（軽減）', exempt: '対象外' }

export const invoiceItemSchema = z.object({
  description: z.string(),
  quantity: numStr,
  /** 単位（式・時間・個など。任意） */
  unit: z.string().default(''),
  unitPrice: numStr,
  rate: z.enum(ITEM_RATES),
})

export const TEMPLATES = { standard: '標準', simple: 'シンプル（合計を大きく）', modern: 'モダン（色帯）', classic: 'クラシック（罫線）' } as const
export type TemplateKey = keyof typeof TEMPLATES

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
  /** 見た目のテンプレート。記載事項はどちらでも同じ */
  template: z.enum(['standard', 'simple', 'modern', 'classic']),
  /** 源泉徴収税額を差し引くか */
  withholding: z.enum(['none', 'on']),
  /** 源泉徴収の対象額: 税抜（消費税額が区分されている場合）か税込か */
  withholdingBase: z.enum(['excluded', 'included']).default('excluded'),
  showLogo: z.boolean(),
  showSeal: z.boolean(),
})

export type InvoiceInput = z.infer<typeof invoiceSchema>
export type InvoiceItem = z.infer<typeof invoiceItemSchema>

export const emptyItem = (): InvoiceItem => ({ description: '', quantity: '1', unit: '', unitPrice: '', rate: 'standard' })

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
  template: 'standard',
  withholding: 'none',
  withholdingBase: 'excluded',
  showLogo: true,
  showSeal: true,
})

export const toNum = (s: string | undefined) => {
  const n = Number((s ?? '').replace(/[,，\s]/g, ''))
  return Number.isFinite(n) ? n : 0
}

/** 明細の金額（1円未満は切り捨て） */
export const lineAmount = (it: Pick<InvoiceItem, 'quantity' | 'unitPrice'>) => {
  const v = Math.round(toNum(it.quantity) * toNum(it.unitPrice) * 1e6) / 1e6
  return v < 0 ? -Math.floor(-v) : Math.floor(v)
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
  /** 課税対象の税抜合計 */
  totalExcluded: number
  /** 消費税の対象外の明細の合計 */
  exemptTotal: number
  /** 小計（税抜）= 課税対象の税抜合計 + 対象外 */
  subtotalExcluded: number
  /** 源泉徴収の対象額 */
  withholdingBaseAmount: number
  /** 源泉徴収税額（withholding が on のとき。対象は税抜合計） */
  withholdingTax: number
  /** 差引ご請求額 = 税込合計 − 源泉徴収税額 */
  netPayable: number
}

/**
 * 税率ごとに合計し、消費税額等を計算する。
 * 適格請求書の端数処理は「一の適格請求書につき、税率ごとに1回」（品目ごとの端数処理の合計は不可）。
 */
export function calcInvoiceTotals(
  inv: Pick<InvoiceInput, 'items' | 'priceMode' | 'rounding'> & Partial<Pick<InvoiceInput, 'withholding' | 'withholdingBase'>>,
): InvoiceTotals {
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
  const exemptTotal = inv.items.filter((i) => i.rate === 'exempt').reduce((s, it) => s + lineAmount(it), 0)
  const taxableIncluded = byRate.reduce((s, r) => s + r.totalIncluded, 0)
  const grandTotal = taxableIncluded + exemptTotal
  const totalExcluded = byRate.reduce((s, r) => s + r.totalExcluded, 0)
  const withholdingBaseAmount = Math.max(0, inv.withholdingBase === 'included' ? taxableIncluded : totalExcluded)
  const withholdingTax = inv.withholding === 'on' ? calcWithholding(withholdingBaseAmount) : 0
  return {
    byRate,
    grandTotal,
    totalTax: byRate.reduce((s, r) => s + r.tax, 0),
    totalExcluded,
    exemptTotal,
    subtotalExcluded: totalExcluded + exemptTotal,
    withholdingBaseAmount,
    withholdingTax,
    netPayable: grandTotal - withholdingTax,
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
  if (reg.status === 'empty') req('registrationNumber', false, '「登録番号」が未記入です（記載事項1）。適格請求書の要件を満たしません。免税事業者の請求書として使う場合は、受け取る側で経過措置の対象になり得ます。')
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
  if (inv.withholding === 'on' && inv.withholdingBase === 'included') {
    issues.push({ field: 'withholdingBase', severity: 'info', message: '消費税額を区分して記載している請求書では、源泉徴収の対象を税抜の金額にできます（国税庁 No.6929）。' })
  }
  if (inv.items.some((i) => i.rate === 'reduced')) {
    issues.push({ severity: 'info', message: '軽減税率の明細には「※」を付け、「※は軽減税率対象」と自動で表記します（記載事項3）。' })
  }
  return issues
}

/** 税区分の表示（10% / 8% / 対象外） */
export const rateLabel = (rate: ItemRate) => (rate === 'exempt' ? '対象外' : `${TAX_RATES[rate].percent}%`)
