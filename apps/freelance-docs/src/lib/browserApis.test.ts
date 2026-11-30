/**
 * ブラウザの API（FileReader・document・window）に触る関数を、最小限の偽物で確かめる。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { installMemoryStorage, type MemoryStorage } from '../test/memoryStorage'
import { initAnalytics, setAnalyticsSink, track } from './analytics'
import { consumeFlash, setFlash } from './flash'
import { readImageAsDataUrl } from './image'
import { hasErrors } from './issues'
import { DRAFT_PREFIX, clearDraft, hasDraft, loadDraft, loadDraftRaw, saveDraft } from './storage'

afterEach(() => {
  vi.unstubAllGlobals()
  setAnalyticsSink(null)
})

describe('flash', () => {
  it('一度だけ取り出せる', () => {
    setFlash('a', 'b')
    expect(consumeFlash()).toEqual(['a', 'b'])
    expect(consumeFlash()).toEqual([])
  })
})

describe('issues', () => {
  it('hasErrors', () => {
    expect(hasErrors([{ severity: 'warning', message: '' }])).toBe(false)
    expect(hasErrors([{ severity: 'error', message: '' }])).toBe(true)
  })
})

describe('storage（下書き）', () => {
  let ls: MemoryStorage
  beforeEach(() => {
    ls = installMemoryStorage()
  })
  it('保存・存在確認・削除', () => {
    expect(hasDraft('terms')).toBe(false)
    expect(saveDraft('terms', { a: 1 })).toBe(true)
    expect(hasDraft('terms')).toBe(true)
    expect(loadDraftRaw('terms')).toEqual({ a: 1 })
    clearDraft('terms')
    expect(hasDraft('terms')).toBe(false)
  })
  it('壊れた下書き・配列・未設定は既定値', () => {
    ls.setItem(DRAFT_PREFIX + 'terms', '{壊')
    expect(loadDraftRaw('terms')).toBeUndefined()
    expect(loadDraft('terms', { x: 1 })).toEqual({ x: 1 })
    ls.setItem(DRAFT_PREFIX + 'terms', '[1]')
    expect(loadDraft('terms', { x: 1 })).toEqual({ x: 1 })
  })
  it('localStorage が例外を投げても落ちない', () => {
    const throwing = {
      getItem: () => {
        throw new Error('denied')
      },
      setItem: () => {
        throw new Error('denied')
      },
      removeItem: () => {
        throw new Error('denied')
      },
    }
    Object.defineProperty(globalThis, 'localStorage', { value: throwing, configurable: true, writable: true })
    expect(hasDraft('terms')).toBe(false)
    expect(loadDraftRaw('terms')).toBeUndefined()
    expect(() => clearDraft('terms')).not.toThrow()
    expect(saveDraft('terms', {})).toBe(false)
  })
  it('localStorage がなければ保存しない', () => {
    Object.defineProperty(globalThis, 'localStorage', { value: undefined, configurable: true, writable: true })
    expect(saveDraft('terms', {})).toBe(false)
  })
})

class FakeFileReader {
  result: string | null = null
  onload: (() => void) | null = null
  onerror: (() => void) | null = null
  static fail = false
  readAsDataURL(f: { type: string }) {
    queueMicrotask(() => {
      if (FakeFileReader.fail) this.onerror?.()
      else {
        this.result = `data:${f.type};base64,AAAA`
        this.onload?.()
      }
    })
  }
}

describe('readImageAsDataUrl', () => {
  beforeEach(() => {
    vi.stubGlobal('FileReader', FakeFileReader)
    FakeFileReader.fail = false
  })
  it('PNG を data URL にする', async () => {
    await expect(readImageAsDataUrl({ type: 'image/png', size: 10 } as File)).resolves.toBe('data:image/png;base64,AAAA')
  })
  it('拒否する形式は読まない', async () => {
    await expect(readImageAsDataUrl({ type: 'image/svg+xml', size: 10 } as File)).rejects.toThrow('SVG')
  })
  it('読み込み失敗', async () => {
    FakeFileReader.fail = true
    await expect(readImageAsDataUrl({ type: 'image/png', size: 10 } as File)).rejects.toThrow('読み込めません')
  })
})

describe('initAnalytics（設定時のみ外部スクリプトを読む）', () => {
  function fakeDom() {
    const appended: { src: string; attrs: Record<string, string> }[] = []
    const doc = {
      createElement: () => {
        const el = { src: '', defer: false, attrs: {} as Record<string, string>, setAttribute(k: string, v: string) { this.attrs[k] = v } }
        return el
      },
      head: { appendChild: (el: { src: string; attrs: Record<string, string> }) => appended.push(el) },
    }
    const win: Record<string, unknown> = {}
    vi.stubGlobal('document', doc)
    vi.stubGlobal('window', win)
    return { appended, win }
  }
  it('plausible: イベント名だけを送る', () => {
    const { appended, win } = fakeDom()
    const calls: unknown[][] = []
    win.plausible = (...a: unknown[]) => calls.push(a)
    expect(initAnalytics({ provider: 'plausible', id: 'example.com' })).toBe(true)
    expect(appended[0].src).toBe('https://plausible.io/js/script.js')
    expect(appended[0].attrs['data-domain']).toBe('example.com')
    track('print_click')
    expect(calls).toEqual([['print_click']])
  })
  it('ga4: dataLayer にイベントを積む', () => {
    const { appended, win } = fakeDom()
    expect(initAnalytics({ provider: 'ga4', id: 'G-TEST' })).toBe(true)
    expect(appended[0].src).toContain('G-TEST')
    track('csv_export')
    const layer = (win.dataLayer as IArguments[]).map((a) => Array.from(a))
    expect(layer.at(-1)).toEqual(['event', 'csv_export'])
    expect(JSON.stringify(layer)).not.toMatch(/サンプル/)
  })
  it('cloudflare: ページビューのみでイベントは送らない', () => {
    const { appended } = fakeDom()
    expect(initAnalytics({ provider: 'cloudflare', id: 'tok' })).toBe(true)
    expect(appended).toHaveLength(1)
    expect(() => track('prereg_click')).not.toThrow()
  })
  it('送信で例外が起きても操作は止まらない', () => {
    setAnalyticsSink(() => {
      throw new Error('blocked')
    })
    expect(() => track('print_click')).not.toThrow()
  })
})
