import { describe, expect, it } from 'vitest'
import { escapeCell, invoiceToCsvRows, parseCsv, toCsv } from './csv'
import { emptyInvoice, type InvoiceInput } from './invoice'

describe('toCsv', () => {
  it('T-V1 基本', () => expect(toCsv([['a', 'b'], ['1', '2']])).toBe('a,b\r\n1,2\r\n'))
  it('T-V2 カンマ・引用符・改行', () => {
    expect(escapeCell('a,b')).toBe('"a,b"')
    expect(escapeCell('a"b')).toBe('"a""b"')
    expect(escapeCell('a\nb')).toBe('"a\nb"')
  })
  it('T-V3 数式の先頭記号', () => {
    for (const s of ['=1+1', '+1', '-1', '@x']) expect(escapeCell(s)).toBe(`'${s}`)
  })
  it('T-V4 日本語・絵文字', () => expect(toCsv([['日本語', '🎨']])).toBe('日本語,🎨\r\n'))
  it('空の表', () => expect(toCsv([])).toBe(''))
  it('読み直すと元に戻る', () => {
    const rows = [['a,b', 'c"d', 'e\r\nf', '日本'], ['', 'x', '1', '2']]
    expect(parseCsv(toCsv(rows))).toEqual(rows)
  })
})

describe('invoiceToCsvRows', () => {
  const inv: InvoiceInput = {
    ...emptyInvoice(),
    items: [
      { description: '作業', quantity: '3', unit: '', unitPrice: '1000', rate: 'standard' },
      { description: '菓子', quantity: '2', unit: '', unitPrice: '500', rate: 'reduced' },
    ],
  }
  it('T-V5 明細と税率ごとの合計', () => {
    const rows = invoiceToCsvRows(inv)
    expect(rows[0][0]).toBe('区分')
    expect(rows.slice(1, 3).map((r) => [r[1], r[4], r[5]])).toEqual([
      ['作業', '3000', '10%'],
      ['菓子', '1000', '8%'],
    ])
    expect(rows.find((r) => r[0] === '10%対象の合計')?.[6]).toBe('300')
    expect(rows.find((r) => r[0] === '8%対象の合計')?.[6]).toBe('80')
    expect(rows.find((r) => r[0] === '税込合計')?.[4]).toBe('4380')
    expect(parseCsv(toCsv(rows))).toEqual(rows)
  })
  it('源泉徴収の行', () => {
    const rows = invoiceToCsvRows({ ...inv, withholding: 'on', items: [{ description: 'x', quantity: '1', unit: '', unitPrice: '100000', rate: 'standard' }] })
    expect(rows.find((r) => r[0] === '源泉徴収税額')?.[4]).toBe('10210')
    expect(rows.find((r) => r[0] === '差引ご請求額')?.[4]).toBe('99790')
  })
})

describe('parseCsv の補足', () => {
  it('末尾に改行がない・空行', () => {
    expect(parseCsv('a,b')).toEqual([['a', 'b']])
    expect(parseCsv('')).toEqual([])
    expect(parseCsv('a,\r\n')).toEqual([['a', '']])
  })
})
