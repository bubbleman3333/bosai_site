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
