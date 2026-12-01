import { describe, expect, it } from 'vitest'
import { parseRoute, routeKey } from './useHashRoute'

describe('parseRoute', () => {
  it('既知のルート', () => {
    expect(parseRoute('#/list')).toEqual({ name: 'list' })
    expect(parseRoute('#/legal/privacy')).toEqual({ name: 'legal/privacy' })
    expect(parseRoute('#/book/')).toEqual({ name: 'book' })
    expect(parseRoute('#/terms')).toEqual({ name: 'terms' })
  })
  it('書類の新規作成と編集', () => {
    expect(parseRoute('#/new/quote')).toEqual({ name: 'new', kind: 'quote' })
    expect(parseRoute('#/new/contract')).toEqual({ name: 'new', kind: 'contract' })
    expect(parseRoute('#/new/terms')).toEqual({ name: 'home' })
    expect(parseRoute('#/new/unknown')).toEqual({ name: 'home' })
    expect(parseRoute('#/doc/abc-123')).toEqual({ name: 'doc', id: 'abc-123' })
    expect(parseRoute('#/doc/a b')).toEqual({ name: 'home' })
  })
  it('旧版の URL を読み替える', () => {
    expect(parseRoute('#/invoice')).toEqual({ name: 'new', kind: 'invoice' })
    expect(parseRoute('#/history')).toEqual({ name: 'list' })
  })
  it('ハッシュが無い・不明なときはページごとの既定の画面', () => {
    expect(parseRoute('')).toEqual({ name: 'home' })
    expect(parseRoute('#/unknown')).toEqual({ name: 'home' })
    expect(parseRoute('', 'new/receipt')).toEqual({ name: 'new', kind: 'receipt' })
    expect(parseRoute('#/unknown', 'gensen')).toEqual({ name: 'gensen' })
    expect(parseRoute('', 'bad')).toEqual({ name: 'home' })
  })
  it('routeKey', () => {
    expect(routeKey({ name: 'new', kind: 'quote' })).toBe('new/quote')
    expect(routeKey({ name: 'doc', id: 'x' })).toBe('doc/x')
    expect(routeKey({ name: 'list' })).toBe('list')
  })
})
