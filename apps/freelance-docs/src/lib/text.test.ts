import { describe, expect, it } from 'vitest'
import { daysBetween, formatDateJa, formatYen, isIsoDate, normalizeAscii } from './text'

describe('text', () => {
  it('T-U1 daysBetween', () => expect(daysBetween('2026-11-01', '2026-12-30')).toBe(59))
  it('T-U2 うるう年をまたぐ', () => expect(daysBetween('2028-02-28', '2028-03-01')).toBe(2))
  it('T-U3 isIsoDate', () => {
    expect(isIsoDate('2026-02-29')).toBe(false)
    expect(isIsoDate('2028-02-29')).toBe(true)
    expect(isIsoDate('2026-13-01')).toBe(false)
    expect(isIsoDate('')).toBe(false)
  })
  it('T-U4 formatDateJa', () => expect(formatDateJa('2026-11-30')).toBe('2026年11月30日'))
  it('T-U5 formatYen', () => expect(formatYen(1234567)).toBe('1,234,567円'))
  it('T-U6 normalizeAscii', () => expect(normalizeAscii('Ｔ１２３ー４５６　７')).toBe('T1234567'))
})

describe('text の補足', () => {
  it('formatDateJa の空・形式外', () => {
    expect(formatDateJa('')).toBe('')
    expect(formatDateJa(undefined)).toBe('')
    expect(formatDateJa('2026/11/30')).toBe('2026/11/30')
  })
})
