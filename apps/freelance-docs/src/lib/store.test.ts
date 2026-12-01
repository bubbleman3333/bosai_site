import { beforeEach, describe, expect, it } from 'vitest'
import { installMemoryStorage, type MemoryStorage } from '../test/memoryStorage'
import { emptyInvoice, type InvoiceInput } from './invoice'
import {
  HISTORY_LIMIT,
  KEYS,
  PARTY_LIMIT,
  addHistory,
  brokenKey,
  clearAll,
  exportBackup,
  importBackup,
  loadHistory,
  loadItems,
  loadParties,
  loadProfile,
  newId,
  saveItems,
  saveParties,
  saveProfile,
  snapshotAsInvoice,
  upsertParty,
} from './store'
import { DRAFT_PREFIX, loadDraft, saveDraft } from './storage'

let ls: MemoryStorage
beforeEach(() => {
  ls = installMemoryStorage()
})

const entry = (i: number) => ({
  kind: 'invoice' as const,
  counterpart: `相手${i}`,
  docDate: '2026-11-30',
  total: i,
  sentVia: 'email' as const,
  sentAt: '2026-11-30',
  memo: '',
  snapshot: {},
  createdAt: new Date(Date.UTC(2026, 0, 1, 0, 0, i)).toISOString(),
})

describe('store', () => {
  it('T-S1 取引先の保存と読み込み', () => {
    const list = [{ id: 'a', name: '株式会社サンプル', address: '東京', memo: '', honorific: '御中' as const, contact: '', paymentTerms: '' }]
    expect(saveParties(list)).toBe(true)
    expect(loadParties()).toEqual(list)
  })
  it('T-S2 壊れた JSON は空として扱い退避', () => {
    ls.setItem(KEYS.parties, '{壊れた')
    expect(loadParties()).toEqual([])
    expect(ls.getItem(brokenKey(KEYS.parties))).toBe('{壊れた')
  })
  it('T-S3 型が違うデータ', () => {
    ls.setItem(KEYS.items, JSON.stringify('文字列'))
    expect(loadItems()).toEqual([])
    expect(ls.getItem(brokenKey(KEYS.items))).not.toBeNull()
  })
  it('T-S4 履歴は100件まで、最古から消える', () => {
    for (let i = 0; i < HISTORY_LIMIT; i++) addHistory(entry(i))
    expect(loadHistory()).toHaveLength(HISTORY_LIMIT)
    addHistory(entry(1000))
    const h = loadHistory()
    expect(h).toHaveLength(HISTORY_LIMIT)
    expect(h.some((e) => e.counterpart === '相手0')).toBe(false)
    expect(h[0].counterpart).toBe('相手1000')
  })
  it('T-S5 保存に失敗したら false', () => {
    ls.failOnSet = true
    expect(saveProfile({ name: 'a', registrationNumber: '', address: '', bankInfo: '' })).toBe(false)
    expect(saveDraft('terms', { a: 1 })).toBe(false)
    expect(addHistory(entry(1))).toBe(false)
  })
  it('T-S6 バックアップの書き出しと読み込み', () => {
    saveProfile({ name: '山田', registrationNumber: 'T7000012050002', address: '', bankInfo: '', logo: 'data:image/png;base64,AAAA' })
    saveParties([{ id: 'p', name: 'A社', address: '', memo: 'm', honorific: '御中', contact: '', paymentTerms: '' }])
    saveItems([{ id: 'i', description: 'デザイン', unitPrice: '1000', unit: '', rate: 'standard' as const }])
    addHistory(entry(1))
    saveDraft('invoice', { ...emptyInvoice(), issuerName: '山田' })
    const b = exportBackup(new Date('2026-11-30T00:00:00Z'))
    const text = JSON.stringify(b)
    clearAll()
    expect(loadParties()).toEqual([])
    expect(importBackup(text)).toEqual({ ok: true })
    expect(exportBackup(new Date('2026-11-30T00:00:00Z'))).toEqual(b)
  })
  it('T-S7 不正なバックアップは何も変えない', () => {
    saveParties([{ id: 'p', name: 'A社', address: '', memo: '', honorific: '御中', contact: '', paymentTerms: '' }])
    expect(importBackup('{"app":"other"}').ok).toBe(false)
    expect(importBackup('not json').ok).toBe(false)
    const bad = { ...exportBackup(), profile: { ...loadProfile(), logo: 'data:image/svg+xml;base64,AAAA' } }
    expect(importBackup(JSON.stringify(bad)).ok).toBe(false)
    expect(loadParties()).toHaveLength(1)
  })
  it('読み込み中に保存が失敗したら元に戻す', () => {
    saveParties([{ id: 'p', name: 'A社', address: '', memo: '', honorific: '御中', contact: '', paymentTerms: '' }])
    const text = JSON.stringify({ ...exportBackup(), parties: [] })
    const orig = ls.setItem.bind(ls)
    let n = 0
    ls.setItem = (k: string, v: string) => {
      if (++n === 2) throw new Error('quota')
      orig(k, v)
    }
    expect(importBackup(text).ok).toBe(false)
    ls.setItem = orig
    expect(loadParties()).toHaveLength(1)
  })
  it('T-S8 第1弾の請求書下書きに既定値を補う', () => {
    const old = { ...emptyInvoice(), issuerName: '旧' } as Partial<InvoiceInput>
    delete old.template
    delete old.withholding
    ls.setItem(DRAFT_PREFIX + 'invoice', JSON.stringify(old))
    const d = loadDraft('invoice', emptyInvoice())
    expect(d).toMatchObject({ issuerName: '旧', template: 'standard', withholding: 'none', showLogo: true })
  })
  it('取引先の上限と同名の上書き', () => {
    expect(upsertParty({ name: 'A社', address: '', memo: '' })).toBe('added')
    expect(upsertParty({ name: 'A社', address: '大阪', memo: '' })).toBe('updated')
    expect(loadParties()).toHaveLength(1)
    expect(loadParties()[0].address).toBe('大阪')
    saveParties(Array.from({ length: PARTY_LIMIT }, (_, i) => ({ id: String(i), name: `社${i}`, address: '', memo: '', honorific: '御中' as const, contact: '', paymentTerms: '' })))
    expect(upsertParty({ name: '新規', address: '', memo: '' })).toBe('limit')
    expect(saveParties(Array.from({ length: PARTY_LIMIT + 1 }, (_, i) => ({ id: String(i), name: '', address: '', memo: '', honorific: '御中' as const, contact: '', paymentTerms: '' })))).toBe(false)
  })
  it('履歴の写しを請求書として読む', () => {
    addHistory({ ...entry(1), snapshot: { ...emptyInvoice(), issuerName: '写し' } })
    expect(snapshotAsInvoice(loadHistory()[0]).issuerName).toBe('写し')
  })
  it('newId は重複しない', () => expect(new Set(Array.from({ length: 50 }, newId)).size).toBe(50))
  it('localStorage がない環境でも落ちない', () => {
    Object.defineProperty(globalThis, 'localStorage', { value: undefined, configurable: true, writable: true })
    expect(loadParties()).toEqual([])
    expect(saveParties([])).toBe(false)
  })
})

describe('store の補足', () => {
  it('写しを明示書として読む・不正な写しはそのまま返す', async () => {
    const { snapshotAsTerms } = await import('./store')
    const e = { ...entry(1), id: 'x', snapshot: { clientName: 'A社' } }
    expect(snapshotAsTerms(e).clientName).toBe('A社')
    const bad = { ...entry(1), id: 'y', snapshot: { clientName: 123 } }
    expect(snapshotAsTerms(bad)).toEqual({ clientName: 123 })
    expect(snapshotAsInvoice({ ...bad, snapshot: { items: 'x' } })).toEqual({ items: 'x' })
  })
  it('id 指定での更新と保存失敗', () => {
    expect(upsertParty({ name: 'A社', address: '', memo: '' })).toBe('added')
    const id = loadParties()[0].id
    expect(upsertParty({ id, name: 'A社（新）', address: '', memo: '' })).toBe('updated')
    expect(loadParties()[0].name).toBe('A社（新）')
    ls.failOnSet = true
    expect(upsertParty({ id, name: 'B', address: '', memo: '' })).toBe('failed')
    expect(upsertParty({ name: '新規', address: '', memo: '' })).toBe('failed')
  })
  it('localStorage がなければ読み込みは失敗を返す', () => {
    const text = JSON.stringify(exportBackup())
    Object.defineProperty(globalThis, 'localStorage', { value: undefined, configurable: true, writable: true })
    expect(importBackup(text).ok).toBe(false)
    expect(() => clearAll()).not.toThrow()
  })
  it('getItem が例外を投げたら空として扱う', () => {
    ls.getItem = () => {
      throw new Error('denied')
    }
    expect(loadParties()).toEqual([])
  })
  it('crypto.randomUUID がなくても id を作れる', () => {
    const orig = globalThis.crypto
    Object.defineProperty(globalThis, 'crypto', { value: undefined, configurable: true, writable: true })
    expect(newId()).toMatch(/^[a-z0-9]+-[a-z0-9]+$/)
    Object.defineProperty(globalThis, 'crypto', { value: orig, configurable: true, writable: true })
  })
  it('下書きなしのバックアップは下書きを消す', () => {
    saveDraft('terms', { clientName: 'x' })
    const b = { ...exportBackup(), drafts: {} }
    expect(importBackup(JSON.stringify(b)).ok).toBe(true)
    expect(ls.getItem(DRAFT_PREFIX + 'terms')).toBeNull()
  })
  it('壊れた下書きはバックアップに含めない', () => {
    ls.setItem(DRAFT_PREFIX + 'invoice', '{壊')
    ls.setItem(DRAFT_PREFIX + 'terms', '[1,2]')
    expect(exportBackup().drafts).toEqual({ terms: undefined, invoice: undefined })
  })
})
