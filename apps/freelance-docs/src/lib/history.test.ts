import { describe, expect, it } from 'vitest'
import { parseCsv, toCsv } from './csv'
import { historyToCsvRows } from './history'

describe('historyToCsvRows', () => {
  it('見出しと各行、CSV で読み直せる', () => {
    const rows = historyToCsvRows([
      { id: '1', kind: 'invoice', counterpart: '株式会社サンプル', docDate: '2026-11-30', total: 99790, sentVia: 'email', sentAt: '2026-11-30', memo: '=注意, "引用"', snapshot: {}, createdAt: '2026-11-30T00:00:00.000Z' },
      { id: '2', kind: 'terms', counterpart: '山田デザイン', docDate: '2026-11-01', sentVia: 'chat', sentAt: '2026-11-01', memo: '', snapshot: {}, createdAt: '2026-11-01T00:00:00.000Z' },
    ])
    expect(rows[0][0]).toBe('種類')
    expect(rows[1].slice(0, 5)).toEqual(['請求書', '株式会社サンプル', '2026-11-30', '99790', 'メール'])
    expect(rows[2][3]).toBe('')
    const back = parseCsv(toCsv(rows))
    expect(back[1][6]).toBe(`'=注意, "引用"`)
  })
})
