import { describe, expect, it } from 'vitest'
import { parseRoute } from './useHashRoute'

describe('parseRoute', () => {
  it('既知のルート', () => {
    expect(parseRoute('#/invoice')).toBe('invoice')
    expect(parseRoute('#/legal/privacy')).toBe('legal/privacy')
    expect(parseRoute('#/book/')).toBe('book')
  })
  it('不明なハッシュは明示書', () => {
    expect(parseRoute('')).toBe('terms')
    expect(parseRoute('#/unknown')).toBe('terms')
    expect(parseRoute('#/legal')).toBe('terms')
  })
})
