/**
 * 発行した書類の管理: 期日の近い請求書、月別の売上、一覧・仕訳の CSV。
 */
import { normalizeBizDoc } from './bizdoc'
import { KIND_META, statusLabel } from './docKinds'
import { daysBetween } from './text'
import { calcInvoiceTotals } from './invoice'
import type { DocRecord } from './store'

export type DueState = 'overdue' | 'soon' | 'later' | 'none'

/** 未入金の請求書の期日の状態（soon は days 日以内） */
export function dueState(d: DocRecord, today: string, days = 7): DueState {
  if (d.kind !== 'invoice' || d.status !== 'issued' || !d.dueDate) return 'none'
  const diff = daysBetween(today, d.dueDate)
  if (diff < 0) return 'overdue'
  if (diff <= days) return 'soon'
  return 'later'
}

/** 期日を過ぎた・近い未入金の請求書（期日の早い順） */
export function upcomingDue(docs: DocRecord[], today: string, days = 7): DocRecord[] {
  return docs
    .filter((d) => {
      const s = dueState(d, today, days)
      return s === 'overdue' || s === 'soon'
    })
    .sort((a, b) => (a.dueDate < b.dueDate ? -1 : a.dueDate > b.dueDate ? 1 : 0))
}

export interface MonthSales {
  /** YYYY-MM */
  month: string
  paid: number
  unpaid: number
  count: number
}

/** 直近 months か月の売上（発行済み・入金済みの請求書。請求日の月で集計。源泉徴収前の税込額） */
export function monthlySales(docs: DocRecord[], today: string, months = 12): MonthSales[] {
  const [y, m] = today.split('-').map(Number)
  const out: MonthSales[] = []
  for (let i = months - 1; i >= 0; i--) {
    const dt = new Date(Date.UTC(y, m - 1 - i, 1))
    out.push({ month: `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`, paid: 0, unpaid: 0, count: 0 })
  }
  const idx = new Map(out.map((x, i) => [x.month, i]))
  for (const d of docs) {
    if (d.kind !== 'invoice' || (d.status !== 'issued' && d.status !== 'paid') || !d.issueDate) continue
    const i = idx.get(d.issueDate.slice(0, 7))
    if (i === undefined) continue
    const gross = calcInvoiceTotals(normalizeBizDoc(d.data, 'invoice')).grandTotal
    if (d.status === 'paid') out[i].paid += gross
    else out[i].unpaid += gross
    out[i].count += 1
  }
  return out
}

export interface Totals {
  billed: number
  paid: number
  unpaid: number
  overdue: number
}

export function salesTotals(docs: DocRecord[], today: string, fromMonth: string): Totals {
  const t: Totals = { billed: 0, paid: 0, unpaid: 0, overdue: 0 }
  for (const d of docs) {
    if (d.kind !== 'invoice') continue
    if (d.status === 'issued') {
      t.unpaid += d.total
      if (dueState(d, today) === 'overdue') t.overdue += d.total
    }
    if ((d.status === 'issued' || d.status === 'paid') && d.issueDate.slice(0, 7) >= fromMonth) {
      t.billed += d.total
      if (d.status === 'paid') t.paid += d.total
    }
  }
  return t
}

/** 一覧の CSV */
export function docsToCsvRows(docs: DocRecord[]): string[][] {
  return [
    ['種類', '番号', '日付', '相手', '件名', '金額', '状態', '期日', '入金日', 'メモ', '作成日時', '更新日時'],
    ...docs.map((d) => [
      KIND_META[d.kind].label,
      d.number,
      d.issueDate,
      d.counterpart,
      d.subject,
      String(d.total),
      statusLabel(d.kind, d.status),
      d.dueDate,
      d.paidAt ?? '',
      d.memo,
      d.createdAt,
      d.updatedAt,
    ]),
  ]
}

export interface JournalOptions {
  /** 源泉徴収税額の借方科目（個人は事業主貸、法人は仮払税金など） */
  withholdingAccount: string
  receivableAccount: string
  salesAccount: string
  bankAccount: string
}
export const DEFAULT_JOURNAL: JournalOptions = { withholdingAccount: '事業主貸', receivableAccount: '売掛金', salesAccount: '売上高', bankAccount: '普通預金' }

/**
 * 会計ソフト向けの仕訳 CSV（汎用形式）。発行済み・入金済みの請求書について
 *   請求日: 売掛金 / 売上高（税率ごと・税込）
 *   入金日: 普通預金（差引額）＋ 事業主貸（源泉徴収税額） / 売掛金
 */
export function journalRows(docs: DocRecord[], o: JournalOptions = DEFAULT_JOURNAL): string[][] {
  const rows: string[][] = [['取引日', '借方勘定科目', '借方金額', '貸方勘定科目', '貸方金額', '税区分', '取引先', '摘要', '書類番号']]
  const sorted = docs.filter((d) => d.kind === 'invoice' && (d.status === 'issued' || d.status === 'paid')).sort((a, b) => (a.issueDate < b.issueDate ? -1 : 1))
  for (const d of sorted) {
    const inv = normalizeBizDoc(d.data, 'invoice')
    const t = calcInvoiceTotals(inv)
    const memo = [d.subject, d.number].filter(Boolean).join(' ')
    const date = d.issueDate || inv.transactionDate
    for (const r of t.byRate) {
      const tax = r.rate === 'reduced' ? '課税売上 8%（軽減）' : '課税売上 10%'
      rows.push([date, o.receivableAccount, String(r.totalIncluded), o.salesAccount, String(r.totalIncluded), tax, d.counterpart, memo, d.number])
    }
    if (t.exemptTotal) rows.push([date, o.receivableAccount, String(t.exemptTotal), o.salesAccount, String(t.exemptTotal), '対象外', d.counterpart, memo, d.number])
    if (d.status === 'paid' && d.paidAt) {
      const net = t.grandTotal - (inv.withholding === 'on' ? t.withholdingTax : 0)
      rows.push([d.paidAt, o.bankAccount, String(net), o.receivableAccount, String(net), '対象外', d.counterpart, `入金 ${memo}`.trim(), d.number])
      if (inv.withholding === 'on' && t.withholdingTax)
        rows.push([d.paidAt, o.withholdingAccount, String(t.withholdingTax), o.receivableAccount, String(t.withholdingTax), '対象外', d.counterpart, `源泉徴収税額 ${memo}`.trim(), d.number])
    }
  }
  return rows
}
