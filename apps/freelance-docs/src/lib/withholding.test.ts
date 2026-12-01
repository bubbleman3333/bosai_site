import { describe, expect, it } from 'vitest'
import { calcWithholding } from './withholding'

describe('calcWithholding', () => {
  it('T-W1', () => expect(calcWithholding(100_000)).toBe(10_210))
  it('T-W2', () => expect(calcWithholding(110_000)).toBe(11_231))
  it('T-W3 100万円ちょうど', () => expect(calcWithholding(1_000_000)).toBe(102_100))
  it('T-W4 100万円超', () => expect(calcWithholding(1_500_000)).toBe(204_200))
  it('T-W5 0円', () => expect(calcWithholding(0)).toBe(0))
  it('T-W6 1円超は切り捨て', () => expect(calcWithholding(1_000_001)).toBe(102_100))
  it('T-W7 負数・NaN は例外', () => {
    expect(() => calcWithholding(-1)).toThrow()
    expect(() => calcWithholding(Number.NaN)).toThrow()
  })
})

import { grossFromNet, withholdingBreakdown } from './withholding'

describe('源泉徴収の内訳と逆算', () => {
  it('100万円を境に税率が切り替わる内訳', () => {
    expect(withholdingBreakdown(500_000)).toEqual({ lowBase: 500_000, highBase: 0, total: 51_050 })
    expect(withholdingBreakdown(1_000_000)).toEqual({ lowBase: 1_000_000, highBase: 0, total: 102_100 })
    expect(withholdingBreakdown(1_000_001)).toEqual({ lowBase: 1_000_000, highBase: 1, total: 102_100 })
    expect(withholdingBreakdown(1_500_000)).toEqual({ lowBase: 1_000_000, highBase: 500_000, total: 204_200 })
    expect(withholdingBreakdown(-5).total).toBe(0)
  })
  it('手取りから額面を逆算（最小の額面）', () => {
    // 99,999円でも100,000円でも手取りは 89,790円になる（切り捨てのため）。最小の 99,999円を返す
    expect(grossFromNet(89_790)).toEqual({ gross: 99_999, tax: 10_209, net: 89_790 })
    expect(grossFromNet(89_791)).toEqual({ gross: 100_001, tax: 10_210, net: 89_791 })
    expect(grossFromNet(0).gross).toBe(0)
    // 100万円の手前と後ろ
    expect(grossFromNet(897_900)).toEqual({ gross: 999_999, tax: 102_099, net: 897_900 })
    const r = grossFromNet(1_000_000)
    expect(r.net).toBeGreaterThanOrEqual(1_000_000)
    expect(r.gross - 1 - Math.floor(((r.gross - 1 - 1_000_000) * 2042) / 10_000) - 102_100).toBeLessThan(1_000_000)
    expect(() => grossFromNet(-1)).toThrow()
  })
  it('消費税込みの受取額から逆算', () => {
    // 100,000円 + 消費税10,000円 − 源泉10,210円 = 99,790円
    expect(grossFromNet(99_790, 10)).toEqual({ gross: 100_000, tax: 10_210, net: 99_790 })
    const r = grossFromNet(1_200_000, 10)
    expect(r.net).toBeGreaterThanOrEqual(1_200_000)
    expect(grossFromNet(1_200_000, 10).gross).toBeGreaterThan(1_000_000)
  })
  it('逆算した額面の手取りは常に目標以上で、1円少ないと目標未満', () => {
    for (const net of [1, 999, 50_000, 123_457, 897_899, 897_901, 2_000_000, 9_999_999]) {
      const r = grossFromNet(net)
      expect(r.net).toBeGreaterThanOrEqual(net)
      const prev = grossFromNet(net).gross - 1
      if (prev >= 0) expect(prev - withholdingBreakdown(prev).total).toBeLessThan(net)
    }
  })
})
