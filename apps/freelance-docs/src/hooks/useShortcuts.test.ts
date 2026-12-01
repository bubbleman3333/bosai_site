import { describe, expect, it } from 'vitest'
import { keyOf } from './useShortcuts'

const ev = (key: string, m: Partial<{ ctrlKey: boolean; metaKey: boolean; shiftKey: boolean; altKey: boolean }> = {}) => ({ key, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, ...m })

describe('keyOf', () => {
  it('修飾キー', () => {
    expect(keyOf(ev('z', { ctrlKey: true }))).toBe('mod+z')
    expect(keyOf(ev('Z', { metaKey: true, shiftKey: true }))).toBe('mod+shift+z')
    expect(keyOf(ev('Enter', { ctrlKey: true }))).toBe('mod+enter')
    expect(keyOf(ev('n', { altKey: true }))).toBe('alt+n')
  })
  it('記号は Shift を含めない', () => {
    expect(keyOf(ev('?', { shiftKey: true }))).toBe('?')
    expect(keyOf(ev('/'))).toBe('/')
    expect(keyOf(ev('Tab', { shiftKey: true }))).toBe('shift+tab')
  })
})
