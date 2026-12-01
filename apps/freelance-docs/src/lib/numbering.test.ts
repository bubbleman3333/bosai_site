import { describe, expect, it } from 'vitest'
import { DEFAULT_PATTERNS, formatNumber, isValidPattern, nextNumber, patternRegex } from './numbering'

describe('通し番号の自動採番', () => {
  it('パターンを展開する', () => {
    expect(formatNumber('INV-{YYYY}{MM}-{NNN}', '2026-12-01', 7)).toBe('INV-202612-007')
    expect(formatNumber('{YY}{MM}{DD}-{N}', '2027-01-05', 12)).toBe('270105-12')
    expect(formatNumber('No.{NNNN}', '2026-12-01', 12345)).toBe('No.12345')
  })
  it('同じ月の最大の連番 +1', () => {
    const existing = ['INV-202612-001', 'INV-202612-009', 'INV-202611-020', 'INV-202612-003', '手入力', ' INV-202612-010 ']
    expect(nextNumber(DEFAULT_PATTERNS.invoice, '2026-12-15', existing)).toBe('INV-202612-011')
  })
  it('月が変わると 1 から', () => {
    expect(nextNumber(DEFAULT_PATTERNS.invoice, '2027-01-01', ['INV-202612-011'])).toBe('INV-202701-001')
  })
  it('年や月を含まないパターンは通算', () => {
    expect(nextNumber('No-{NNNN}', '2027-01-01', ['No-0041', 'No-0007'])).toBe('No-0042')
  })
  it('記号を含む接頭辞も正しく扱う', () => {
    expect(patternRegex('A.(1)+{NN}', '2026-01-01').test('A.(1)+05')).toBe(true)
    expect(patternRegex('A.(1)+{NN}', '2026-01-01').test('AX(1)+05')).toBe(false)
    expect(nextNumber('A.(1)+{NN}', '2026-01-01', ['A.(1)+05'])).toBe('A.(1)+06')
  })
  it('連番の記号が無いパターンには連番を足す', () => {
    expect(isValidPattern('INV-{YYYY}')).toBe(false)
    expect(isValidPattern('{N}-{N}')).toBe(false)
    expect(nextNumber('INV-{YYYY}', '2026-12-01', [])).toBe('INV-2026-001')
  })
  it('桁あふれ', () => {
    expect(nextNumber('Q{NN}', '2026-12-01', ['Q99'])).toBe('Q100')
    expect(nextNumber('Q{NN}', '2026-12-01', ['Q100'])).toBe('Q101')
  })
})
