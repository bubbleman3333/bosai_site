import { describe, expect, it } from 'vitest'
import { TRANSITIONAL_PERIODS } from '../config/rules'
import { daysBetween } from './text'
import { calcTransitional, findTransitionalPeriod } from './transitional'

const calc = (date: string, amount = 110_000, rate: 'standard' | 'reduced' = 'standard') =>
  calcTransitional({ date, amount, rate })

describe('経過措置の期間の境界（110,000円・標準）', () => {
  it('T-X1 制度開始前', () =>
    expect(calc('2023-09-30')).toMatchObject({ phase: 'before-invoice', percent: 100, fullTax: 10000, deductible: 10000, nonDeductible: 0 }))
  it('T-X2 制度開始日', () =>
    expect(calc('2023-10-01')).toMatchObject({ phase: 'transitional', percent: 80, fullTax: 10000, deductible: 8000, nonDeductible: 2000 }))
  it('T-X3 80%の最終日', () => expect(calc('2026-09-30')).toMatchObject({ percent: 80, deductible: 8000 }))
  it('T-X4 70%の初日', () =>
    expect(calc('2026-10-01')).toMatchObject({ percent: 70, fullTax: 10000, deductible: 7000, nonDeductible: 3000 }))
  it('T-X5 70%の最終日', () => expect(calc('2028-09-30')).toMatchObject({ percent: 70, deductible: 7000 }))
  it('T-X6 50%の初日', () => expect(calc('2028-10-01')).toMatchObject({ percent: 50, deductible: 5000 }))
  it('T-X7 50%→30%', () => {
    expect(calc('2030-09-30')).toMatchObject({ percent: 50 })
    expect(calc('2030-10-01')).toMatchObject({ percent: 30, deductible: 3000 })
  })
  it('T-X8 30%の最終日', () => expect(calc('2031-09-30')).toMatchObject({ percent: 30, deductible: 3000 }))
  it('T-X9 終了後', () =>
    expect(calc('2031-10-01')).toMatchObject({ phase: 'after', percent: 0, fullTax: 10000, deductible: 0, nonDeductible: 10000 }))
})

describe('経過措置の金額計算', () => {
  it('T-X10 軽減税率', () =>
    expect(calc('2026-11-30', 108_000, 'reduced')).toMatchObject({ percent: 70, fullTax: 8000, deductible: 5600, deductibleNational: 4368 }))
  it('T-X11 端数', () => expect(calc('2026-11-30', 10_000)).toMatchObject({ fullTax: 909, deductible: 636, nonDeductible: 273 }))
  it('T-X12 端数2', () => expect(calc('2026-11-30', 33_333)).toMatchObject({ fullTax: 3030, deductible: 2121 }))
  it('T-X13 1円', () => expect(calc('2025-01-15', 1)).toMatchObject({ fullTax: 0, deductible: 0 }))
  it('T-X14 0円', () =>
    expect(calc('2026-11-30', 0)).toMatchObject({ fullTax: 0, deductible: 0, nonDeductible: 0, deductibleNational: 0 }))
  it('T-X15 国税分が誤差でずれない', () => expect(calc('2026-11-30', 110_000).deductibleNational).toBe(5460))
  it('T-X16 誤差で1円ずれない', () => expect(calc('2024-04-01', 1_100)).toMatchObject({ fullTax: 100, deductible: 80 }))
  it('T-X17 不正な入力は例外', () => {
    expect(() => calc('2026-02-30')).toThrow()
    expect(() => calc('2026-11-30', -1)).toThrow()
    expect(() => calc('2026-11-30', Number.NaN)).toThrow()
  })
  it('T-X18 findTransitionalPeriod', () =>
    expect(findTransitionalPeriod('2026-10-01')).toEqual({ from: '2026-10-01', to: '2028-09-30', percent: 70 }))
  it('T-X19 期間表にすき間・重複がない', () => {
    for (let i = 0; i < TRANSITIONAL_PERIODS.length - 1; i++) {
      expect(daysBetween(TRANSITIONAL_PERIODS[i].to, TRANSITIONAL_PERIODS[i + 1].from)).toBe(1)
    }
    for (const p of TRANSITIONAL_PERIODS) expect(p.from <= p.to).toBe(true)
  })
})
