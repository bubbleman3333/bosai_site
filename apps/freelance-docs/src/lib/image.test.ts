import { describe, expect, it } from 'vitest'
import { checkImageFile, isSafeImageDataUrl } from './image'

describe('checkImageFile', () => {
  it('PNG 200KB は可', () => expect(checkImageFile({ type: 'image/png', size: 200 * 1024 }).ok).toBe(true))
  it('PNG 301KB は不可', () => {
    const r = checkImageFile({ type: 'image/png', size: 301 * 1024 })
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.reason).toContain('300KB')
  })
  it('SVG は不可', () => {
    const r = checkImageFile({ type: 'image/svg+xml', size: 100 })
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.reason).toContain('SVG')
  })
  it('text/plain は不可', () => expect(checkImageFile({ type: 'text/plain', size: 10 }).ok).toBe(false))
  it('JPEG・WebP は可', () => {
    expect(checkImageFile({ type: 'image/jpeg', size: 10 }).ok).toBe(true)
    expect(checkImageFile({ type: 'image/webp', size: 10 }).ok).toBe(true)
  })
  it('data URL の検証', () => {
    expect(isSafeImageDataUrl('data:image/png;base64,iVBORw0KGgo=')).toBe(true)
    expect(isSafeImageDataUrl('data:image/svg+xml;base64,PHN2Zz4=')).toBe(false)
    expect(isSafeImageDataUrl('javascript:alert(1)')).toBe(false)
  })
})
