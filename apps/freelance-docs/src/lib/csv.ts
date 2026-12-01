import { TAX_RATES } from '../config/rules'
import { calcInvoiceTotals, lineAmount, type InvoiceInput } from './invoice'

const DANGEROUS_PREFIX = /^[=+\-@\t\r]/

/** 1セルをエスケープする。数式として実行されうる先頭記号には ' を付ける */
export function escapeCell(v: string | number): string {
  let s = String(v ?? '')
  if (DANGEROUS_PREFIX.test(s)) s = `'${s}`
  if (/[",\r\n]/.test(s)) s = `"${s.replace(/"/g, '""')}"`
  return s
}

/** RFC 4180 形式（カンマ区切り・CRLF）。各行の末尾にも CRLF を付ける */
export function toCsv(rows: (string | number)[][]): string {
  return rows.map((r) => r.map(escapeCell).join(',')).join('\r\n') + (rows.length ? '\r\n' : '')
}

/** toCsv の逆（テストと読み直し用）。数式対策の ' は取り除かない */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"'
        i++
      } else if (c === '"') quoted = false
      else cell += c
    } else if (c === '"') quoted = true
    else if (c === ',') {
      row.push(cell)
      cell = ''
    } else if (c === '\r' && text[i + 1] === '\n') {
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
      i++
    } else cell += c
  }
  if (cell !== '' || row.length) {
    row.push(cell)
    rows.push(row)
  }
  return rows
}

/** 請求書の明細と税率ごとの合計を CSV の行にする */
export function invoiceToCsvRows(inv: InvoiceInput): string[][] {
  const t = calcInvoiceTotals(inv)
  const mode = inv.priceMode === 'excluded' ? '税抜' : '税込'
  const rows: string[][] = [['区分', '内容', '数量', `単価（${mode}）`, `金額（${mode}）`, '税率', '消費税額等']]
  for (const it of inv.items.filter((i) => i.description || i.unitPrice)) {
    rows.push(['明細', it.description, it.quantity, it.unitPrice.replace(/,/g, ''), String(lineAmount(it)), `${TAX_RATES[it.rate].percent}%`, ''])
  }
  for (const r of t.byRate) {
    rows.push([`${r.percent}%対象の合計`, '', '', '', String(r.subtotal), `${r.percent}%`, String(r.tax)])
  }
  rows.push(['税込合計', '', '', '', String(t.grandTotal), '', String(t.totalTax)])
  if (inv.withholding === 'on') {
    rows.push(['源泉徴収税額', '', '', '', String(t.withholdingTax), '', ''])
    rows.push(['差引ご請求額', '', '', '', String(t.netPayable), '', ''])
  }
  return rows
}
