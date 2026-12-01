import { describe, expect, it } from 'vitest'
import { emptyBizDoc } from './bizdoc'
import { makeRecord } from './docs'
import { emptyItem } from './invoice'
import { DEFAULT_JOURNAL, docsToCsvRows, dueState, journalRows, monthlySales, salesTotals, upcomingDue } from './ledger'
import type { DocRecord } from './store'
import type { DocStatus } from './docKinds'

const inv = (status: DocStatus, issueDate: string, due: string, p: Record<string, unknown> = {}, extra: Partial<DocRecord> = {}) =>
  makeRecord(
    'invoice',
    { ...emptyBizDoc('invoice'), buyerName: 'A社', invoiceNumber: `INV-${issueDate}`, issueDate, transactionDate: issueDate, paymentDueDate: due, items: [{ ...emptyItem(), description: '制作', unitPrice: '100000' }], ...p },
    { status, ...extra },
  )

const today = '2026-12-10'

describe('期日', () => {
  it('期日の状態（未入金の請求書だけ）', () => {
    expect(dueState(inv('issued', '2026-11-01', '2026-12-09'), today)).toBe('overdue')
    expect(dueState(inv('issued', '2026-11-01', '2026-12-10'), today)).toBe('soon')
    expect(dueState(inv('issued', '2026-11-01', '2026-12-17'), today)).toBe('soon')
    expect(dueState(inv('issued', '2026-11-01', '2026-12-18'), today)).toBe('later')
    expect(dueState(inv('paid', '2026-11-01', '2026-12-09'), today)).toBe('none')
    expect(dueState(inv('issued', '2026-11-01', ''), today)).toBe('none')
  })
  it('期日が近い順', () => {
    const list = [inv('issued', '2026-11-01', '2026-12-15'), inv('issued', '2026-11-01', '2026-12-01'), inv('issued', '2026-11-01', '2027-01-31'), inv('draft', '2026-11-01', '2026-12-11')]
    expect(upcomingDue(list, today).map((d) => d.dueDate)).toEqual(['2026-12-01', '2026-12-15'])
  })
})

describe('月別の売上', () => {
  it('直近12か月、入金済みと未入金を分ける（税込・源泉徴収前）', () => {
    const list = [
      inv('paid', '2026-12-01', '', { withholding: 'on' }),
      inv('issued', '2026-12-05', ''),
      inv('issued', '2026-10-31', ''),
      inv('draft', '2026-12-05', ''),
      inv('issued', '2025-12-01', ''),
      makeRecord('quote', { ...emptyBizDoc('quote'), issueDate: '2026-12-01' }, { status: 'issued' }),
    ]
    const m = monthlySales(list, today)
    expect(m).toHaveLength(12)
    expect(m[0].month).toBe('2026-01')
    expect(m[11]).toEqual({ month: '2026-12', paid: 110000, unpaid: 110000, count: 2 })
    expect(m[9]).toEqual({ month: '2026-10', paid: 0, unpaid: 110000, count: 1 })
    expect(monthlySales(list, '2027-01-15', 3).map((x) => x.month)).toEqual(['2026-11', '2026-12', '2027-01'])
  })
  it('合計（未入金・期日超過）', () => {
    const list = [inv('paid', '2026-12-01', ''), inv('issued', '2026-12-05', '2026-12-01'), inv('issued', '2026-01-05', '2027-01-01')]
    expect(salesTotals(list, today, '2026-12')).toEqual({ billed: 220000, paid: 110000, unpaid: 220000, overdue: 110000 })
  })
})

describe('CSV', () => {
  it('一覧', () => {
    const rows = docsToCsvRows([inv('paid', '2026-12-01', '2026-12-31', {}, { paidAt: '2026-12-20', memo: 'm' })])
    expect(rows[0][0]).toBe('種類')
    expect(rows[1]).toEqual(expect.arrayContaining(['請求書', 'INV-2026-12-01', '2026-12-01', 'A社', '制作', '110000', '入金済み', '2026-12-31', '2026-12-20', 'm']))
  })
  it('仕訳: 売上（税率ごと）と入金・源泉徴収', () => {
    const d = inv('paid', '2026-12-01', '', {
      withholding: 'on',
      items: [
        { ...emptyItem(), description: '制作', unitPrice: '100000' },
        { ...emptyItem(), description: '菓子', unitPrice: '1000', rate: 'reduced' },
        { ...emptyItem(), description: '交通費', unitPrice: '500', rate: 'exempt' },
      ],
    }, { paidAt: '2026-12-25' })
    const rows = journalRows([d, inv('draft', '2026-12-01', '')])
    expect(rows.slice(1).map((r) => [r[0], r[1], r[2], r[3], r[5]])).toEqual([
      ['2026-12-01', '売掛金', '110000', '売上高', '課税売上 10%'],
      ['2026-12-01', '売掛金', '1080', '売上高', '課税売上 8%（軽減）'],
      ['2026-12-01', '売掛金', '500', '売上高', '対象外'],
      ['2026-12-25', '普通預金', String(111580 - 10312), '売掛金', '対象外'],
      ['2026-12-25', '事業主貸', '10312', '売掛金', '対象外'],
    ])
    const corp = journalRows([d], { ...DEFAULT_JOURNAL, withholdingAccount: '仮払税金' })
    expect(corp.at(-1)?.[1]).toBe('仮払税金')
    // 未入金なら入金の行は無い
    expect(journalRows([inv('issued', '2026-12-01', '')])).toHaveLength(2)
  })
})
