/**
 * 見積書・発注書・納品書・請求書・領収書（同じ形の書類）の入力と計算・チェック・変換。
 * 金額と税の計算は invoice.ts の calcInvoiceTotals（税率ごとに1回の端数処理）を使う。
 */
import { z } from 'zod'
import type { Issue } from './issues'
import { BIZ_KINDS, KIND_META, type BizKind } from './docKinds'
import { calcDueDate } from './paymentTerms'
import { addDays } from './dates'
import { calcInvoiceTotals, checkInvoice, emptyInvoice, emptyItem, invoiceItemSchema, invoiceSchema, toNum, type InvoiceInput } from './invoice'
import { checkRegistrationNumber } from './registrationNumber'
import { isIsoDate } from './text'

const optionalDate = z.string().refine((s) => s === '' || isIsoDate(s), { message: '日付の形式が正しくありません' })

export const COLORS = {
  navy: '#1e3a6e',
  teal: '#0f766e',
  green: '#2f6b2f',
  wine: '#8a2846',
  orange: '#a4480e',
  gray: '#3f4654',
} as const
export const COLOR_LABEL: Record<keyof typeof COLORS, string> = { navy: '紺', teal: '青緑', green: '緑', wine: 'えんじ', orange: '橙', gray: '墨' }
export const MARGINS = { narrow: '狭い（8mm）', normal: '標準（12mm）', wide: '広い（18mm）' } as const
export const MARGIN_MM: Record<keyof typeof MARGINS, number> = { narrow: 8, normal: 12, wide: 18 }
export const RECEIPT_METHODS = { transfer: '銀行振込', cash: '現金', card: 'クレジットカード', other: 'その他' } as const
export const HONORIFICS = ['御中', '様', ''] as const

export const bizDocSchema = invoiceSchema.extend({
  kind: z.enum(BIZ_KINDS),
  items: z.array(invoiceItemSchema),
  subject: z.string().default(''),
  buyerHonorific: z.enum(HONORIFICS).default('御中'),
  buyerAddress: z.string().default(''),
  /** 見積の有効期限 */
  validUntil: optionalDate.default(''),
  /** 発注書の納期 */
  deliveryDate: optionalDate.default(''),
  deliveryPlace: z.string().default(''),
  /** 支払条件（paymentTerms.ts のプリセット id。'' は手入力） */
  paymentTerms: z.string().default(''),
  /** 領収書の但し書き */
  receiptFor: z.string().default(''),
  receiptMethod: z.enum(['transfer', 'cash', 'card', 'other']).default('transfer'),
  color: z.enum(Object.keys(COLORS) as [keyof typeof COLORS, ...(keyof typeof COLORS)[]]).default('navy'),
  margin: z.enum(['narrow', 'normal', 'wide']).default('normal'),
  showStampBox: z.boolean().default(true),
})

export type BizDoc = z.infer<typeof bizDocSchema>

export interface BizDefaults {
  template?: BizDoc['template']
  color?: BizDoc['color']
  rounding?: BizDoc['rounding']
  paymentTerms?: string
}

export function emptyBizDoc(kind: BizKind, d: BizDefaults = {}): BizDoc {
  return {
    ...emptyInvoice(),
    kind,
    subject: '',
    buyerHonorific: kind === 'receipt' ? '様' : '御中',
    buyerAddress: '',
    validUntil: '',
    deliveryDate: '',
    deliveryPlace: '',
    paymentTerms: kind === 'invoice' ? (d.paymentTerms ?? '') : '',
    receiptFor: '',
    receiptMethod: 'transfer',
    color: d.color ?? 'navy',
    margin: 'normal',
    showStampBox: true,
    template: d.template ?? 'standard',
    rounding: d.rounding ?? 'floor',
  }
}

/** 保存データ（古い版や壊れた値を含みうる）を、既定値で補った書類にする */
export function normalizeBizDoc(raw: unknown, kind: BizKind): BizDoc {
  const base = emptyBizDoc(kind)
  if (!raw || typeof raw !== 'object') return base
  const r = raw as Record<string, unknown>
  const merged: Record<string, unknown> = { ...base }
  for (const [k, v] of Object.entries(r)) {
    if (k === 'items') continue
    const field = (bizDocSchema.shape as Record<string, z.ZodType>)[k]
    if (field && field.safeParse(v).success) merged[k] = v
  }
  const items = Array.isArray(r.items) ? r.items : []
  merged.items = items
    .map((it) => invoiceItemSchema.safeParse({ ...emptyItem(), ...(it && typeof it === 'object' ? it : {}) }))
    .filter((x) => x.success)
    .map((x) => x.data)
  if ((merged.items as unknown[]).length === 0) merged.items = [emptyItem()]
  merged.kind = kind
  return merged as BizDoc
}

export const filledItems = (d: Pick<InvoiceInput, 'items'>) => d.items.filter((i) => i.description.trim() || i.unitPrice.trim())

/** 書面に出す金額（源泉徴収があれば差引額） */
export function billedAmount(d: BizDoc): number {
  const t = calcInvoiceTotals(d)
  return d.withholding === 'on' && (d.kind === 'invoice' || d.kind === 'quote') ? t.netPayable : t.grandTotal
}

const blank = (s: string | undefined) => !s || !s.trim()

/** 書類の種類ごとのチェック。請求書は適格請求書の記載事項、領収書は適格簡易請求書の記載事項を目安にする */
export function checkBizDoc(d: BizDoc): Issue[] {
  if (d.kind === 'invoice') return checkInvoice(d)
  const issues: Issue[] = []
  const meta = KIND_META[d.kind]
  if (blank(d.issuerName)) issues.push({ field: 'issuerName', severity: 'error', message: '「発行者の氏名または名称」が未記入です。' })
  if (d.kind !== 'receipt' && blank(d.buyerName)) issues.push({ field: 'buyerName', severity: 'error', message: `「${meta.partyLabel}」が未記入です。` })
  if (filledItems(d).length === 0) issues.push({ field: 'items', severity: 'error', message: '明細が1件もありません。' })
  d.items.forEach((it, idx) => {
    if (blank(it.description) && !blank(it.unitPrice)) issues.push({ field: `items.${idx}.description`, severity: 'error', message: `明細${idx + 1}行目の「内容」が未記入です。` })
  })
  if (blank(d.issueDate)) issues.push({ field: 'issueDate', severity: 'warning', message: `「${meta.dateLabel}」が未記入です。` })
  if (d.kind === 'quote') {
    if (blank(d.validUntil)) issues.push({ field: 'validUntil', severity: 'warning', message: '見積の有効期限を書いておくと、後から条件が変わったときに困りません。' })
    else if (!blank(d.issueDate) && d.validUntil < d.issueDate) issues.push({ field: 'validUntil', severity: 'warning', message: '有効期限が見積日より前です。' })
  }
  if (d.kind === 'order') {
    if (blank(d.deliveryDate)) issues.push({ field: 'deliveryDate', severity: 'warning', message: '納期が未記入です。フリーランスへの発注では、給付を受領する期日の明示が必要です（取引条件明示書も確認してください）。' })
  }
  if (d.kind === 'receipt') {
    if (blank(d.receiptFor)) issues.push({ field: 'receiptFor', severity: 'warning', message: '但し書き（何の代金か）が未記入です。「お品代として」より具体的に書くのがおすすめです。' })
    const reg = checkRegistrationNumber(d.registrationNumber)
    if (reg.status === 'empty') issues.push({ field: 'registrationNumber', severity: 'info', message: '登録番号を書くと、適格簡易請求書（インボイス）として使えます（取引年月日・税率ごとの合計と税額も自動で記載します）。' })
    else if (reg.status === 'bad-format') issues.push({ field: 'registrationNumber', severity: 'error', message: `登録番号：${reg.message}` })
  }
  if (d.items.some((i) => i.rate === 'reduced')) issues.push({ severity: 'info', message: '軽減税率の明細には「※」を付けて表記します。' })
  return issues
}

/** 収入印紙が必要になりうる額か（紙の領収書・記載金額5万円以上。消費税額を区分していれば税抜で判定） */
export function needsRevenueStamp(d: BizDoc): boolean {
  if (d.kind !== 'receipt') return false
  const t = calcInvoiceTotals(d)
  return t.subtotalExcluded >= 50_000
}

export interface ConvertContext {
  today: string
  number: string
  shift?: 'none' | 'before' | 'after'
}

/** 書類を別の種類に変換する（見積→請求など）。明細・宛先・発行者を引き継ぎ、日付と番号は新しくする */
export function convertBizDoc(src: BizDoc, to: BizKind, ctx: ConvertContext): BizDoc {
  const d: BizDoc = { ...src, items: src.items.map((i) => ({ ...i })), kind: to, invoiceNumber: ctx.number, issueDate: ctx.today, validUntil: '' }
  const tx = src.kind === 'order' && src.deliveryDate ? src.deliveryDate : src.kind === 'delivery' ? src.issueDate || src.transactionDate : src.transactionDate
  if (to === 'invoice') {
    d.transactionDate = tx || ctx.today
    if (src.kind !== 'quote' && src.kind !== 'order') d.transactionDateEnd = src.transactionDateEnd
    d.paymentDueDate = src.paymentTerms ? calcDueDate({ termId: src.paymentTerms, issueDate: ctx.today, transactionDate: d.transactionDate, transactionDateEnd: d.transactionDateEnd, shift: ctx.shift }) : ''
  }
  if (to === 'delivery') d.transactionDate = tx || ctx.today
  if (to === 'order') {
    d.deliveryDate = ''
  }
  if (to === 'receipt') {
    d.receiptFor = `${src.subject || filledItems(src)[0]?.description || 'お品代'}として`
    d.transactionDate = ctx.today
    d.withholding = 'none'
    d.paymentDueDate = ''
    // 源泉徴収のある請求書なら、受け取る額は差引額になる
    if (src.withholding === 'on') {
      d.notes = [src.notes, `源泉徴収税額 ${calcInvoiceTotals(src).withholdingTax.toLocaleString('ja-JP')}円を差し引いた額を受領しました。`].filter(Boolean).join('\n')
    }
  }
  if (src.kind === 'quote' && to !== 'quote') d.notes = src.notes
  return d
}

/** 見積の有効期限の既定値（見積日から30日） */
export const defaultValidUntil = (issueDate: string) => (isIsoDate(issueDate) ? addDays(issueDate, 30) : '')

/** 明細の数値の入力を整える（全角数字・カンマ・空白） */
export function normalizeNumberInput(s: string): string {
  return s.replace(/[０-９．－]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/[,，\s円¥￥]/g, '')
}

export const amountOf = (s: string) => toNum(s)

/** 自分の情報（台帳）を、空いている発行者欄に入れる */
export function withProfile(d: BizDoc, p: { name: string; registrationNumber: string; address: string; bankInfo: string }): BizDoc {
  return {
    ...d,
    issuerName: d.issuerName || p.name,
    registrationNumber: d.registrationNumber || p.registrationNumber,
    issuerAddress: d.issuerAddress || p.address,
    bankInfo: d.bankInfo || p.bankInfo,
  }
}
