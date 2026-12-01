import { describe, expect, it } from 'vitest'
import { calcTransitionalYear, capForPeriod, transitionalYearToCsvRows, type YearRowInput } from './transitionalYear'

const row = (date: string, amount: number): YearRowInput => ({ date, amount, rate: 'standard' })
const y2027 = { periodStart: '2027-01-01', periodEnd: '2027-12-31' }

describe('calcTransitionalYear', () => {
  it('T-Y1 1億円の上限', () => {
    const r = calcTransitionalYear({ ...y2027, rows: [row('2027-02-01', 60_000_000), row('2027-06-01', 60_000_000)] })
    expect(r.cap).toBe(100_000_000)
    expect(r.rows[0]).toMatchObject({ eligible: 60_000_000, excluded: 0, deductible: 3_818_181 })
    expect(r.rows[1]).toMatchObject({ eligible: 40_000_000, excluded: 20_000_000, deductible: 2_545_454 })
    expect(r.totals.deductible).toBe(6_363_635)
  })
  it('T-Y2 10億円の上限と割合の切替', () => {
    const r = calcTransitionalYear({ periodStart: '2026-01-01', periodEnd: '2026-12-31', rows: [row('2026-02-01', 60_000_000), row('2026-11-01', 60_000_000)] })
    expect(r.cap).toBe(1_000_000_000)
    expect(r.totals.excluded).toBe(0)
    expect(r.rows.map((x) => [x.percent, x.deductible])).toEqual([
      [80, 4_363_636],
      [70, 3_818_181],
    ])
    expect(r.totals.deductible).toBe(8_181_817)
  })
  it('T-Y3 上限なし', () => {
    const r = calcTransitionalYear({ periodStart: '2024-01-01', periodEnd: '2024-12-31', rows: [row('2024-06-01', 2_000_000_000)] })
    expect(r.cap).toBeNull()
    expect(r.totals.excluded).toBe(0)
  })
  it('T-Y4 順序に依存しない', () => {
    const a = calcTransitionalYear({ ...y2027, rows: [row('2027-02-01', 60_000_000), row('2027-06-01', 60_000_000)] })
    const b = calcTransitionalYear({ ...y2027, rows: [row('2027-06-01', 60_000_000), row('2027-02-01', 60_000_000)] })
    expect(b.totals).toEqual(a.totals)
    expect(b.rows.map((r) => [r.date, r.eligible, r.deductible])).toEqual(a.rows.map((r) => [r.date, r.eligible, r.deductible]))
  })
  it('T-Y5 期間外の行は含めない', () => {
    const r = calcTransitionalYear({ ...y2027, rows: [row('2026-12-31', 1_000_000), row('2027-01-05', 1_100)] })
    expect(r.warnings).toHaveLength(1)
    expect(r.totals.amount).toBe(1_100)
  })
  it('T-Y6 ちょうど1億円', () => expect(calcTransitionalYear({ ...y2027, rows: [row('2027-03-01', 100_000_000)] }).totals.excluded).toBe(0))
  it('T-Y7 1億円＋1円', () => expect(calcTransitionalYear({ ...y2027, rows: [row('2027-03-01', 100_000_001)] }).totals.excluded).toBe(1))
  it('T-Y8 行なし', () => expect(calcTransitionalYear({ ...y2027, rows: [] }).totals).toEqual({ amount: 0, eligible: 0, excluded: 0, deductible: 0 }))
  it('T-Y9 上限の境界', () => {
    expect(capForPeriod('2026-09-30')).toBe(1_000_000_000)
    expect(capForPeriod('2026-10-01')).toBe(100_000_000)
    expect(capForPeriod('2024-09-30')).toBeNull()
    expect(capForPeriod('2024-10-01')).toBe(1_000_000_000)
  })
  it('不正な課税期間は例外', () => {
    expect(() => calcTransitionalYear({ periodStart: '2027-12-31', periodEnd: '2027-01-01', rows: [] })).toThrow()
    expect(() => calcTransitionalYear({ periodStart: '2027/01/01', periodEnd: '2027-12-31', rows: [] })).toThrow()
  })
  it('不正な行は警告', () => {
    const r = calcTransitionalYear({ ...y2027, rows: [{ date: '', amount: 1000, rate: 'standard' }, row('2027-01-01', Number.NaN)] })
    expect(r.warnings).toHaveLength(2)
  })
  it('CSV の行', () => {
    const r = calcTransitionalYear({ ...y2027, rows: [row('2027-02-01', 60_000_000), row('2026-12-01', 1)] })
    const rows = transitionalYearToCsvRows(r)
    expect(rows[0][0]).toBe('取引日')
    expect(rows.at(-1)).toEqual(['合計', '60000000', '', '60000000', '0', '', '3818181'])
    expect(rows.some((x) => x[3] === '期間外')).toBe(true)
  })
})
