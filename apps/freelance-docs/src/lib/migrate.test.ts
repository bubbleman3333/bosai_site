import { beforeEach, describe, expect, it } from 'vitest'
import { installMemoryStorage, type MemoryStorage } from '../test/memoryStorage'
import { emptyInvoice } from './invoice'
import { historyToDocs, invoiceDraftToDoc, runMigrations, v1ToDocs } from './migrate'
import { DRAFT_PREFIX } from './storage'
import { KEYS, SCHEMA_VERSION, exportBackup, importBackup, loadDocs, type HistoryEntry } from './store'

let ls: MemoryStorage
beforeEach(() => {
  ls = installMemoryStorage()
})

const hist = (p: Partial<HistoryEntry> = {}): HistoryEntry => ({
  id: 'h1',
  kind: 'invoice',
  counterpart: 'A社',
  docDate: '2026-11-30',
  total: 110000,
  sentVia: 'email',
  sentAt: '2026-11-30',
  memo: 'メモ',
  snapshot: { ...emptyInvoice(), buyerName: 'A社', invoiceNumber: '42', issueDate: '2026-11-30', paymentDueDate: '2026-12-31', items: [{ description: 'ロゴ', quantity: '1', unitPrice: '100000', rate: 'standard' }] },
  createdAt: '2026-11-30T01:02:03.000Z',
  ...p,
})

describe('旧版（v1）からの移行', () => {
  it('履歴の請求書 → 未入金の請求書。送付の記録とメモを引き継ぐ', () => {
    const [d] = historyToDocs([hist()])
    expect(d).toMatchObject({ id: 'h-h1', kind: 'invoice', status: 'issued', number: '42', counterpart: 'A社', total: 110000, dueDate: '2026-12-31', sentVia: 'email', sentAt: '2026-11-30', memo: 'メモ', createdAt: '2026-11-30T01:02:03.000Z' })
    expect((d.data.items as { unit: string }[])[0].unit).toBe('')
  })
  it('履歴の明示書 → 明示書', () => {
    const [d] = historyToDocs([hist({ kind: 'terms', snapshot: { clientName: 'B社', rewardAmount: '5000' } })])
    expect(d).toMatchObject({ kind: 'terms', counterpart: 'B社', total: 5000 })
  })
  it('日時が壊れていても移行できる', () => {
    expect(historyToDocs([hist({ createdAt: 'x' })])[0].createdAt).toMatch(/^\d{4}-/)
  })
  it('空の請求書の下書きは移さない', () => {
    expect(invoiceDraftToDoc(emptyInvoice())).toBeNull()
    expect(invoiceDraftToDoc(undefined)).toBeNull()
    expect(invoiceDraftToDoc({ ...emptyInvoice(), buyerName: 'C社' })).toMatchObject({ status: 'draft', counterpart: 'C社', id: 'draft-invoice-v1' })
    expect(v1ToDocs([hist()], { ...emptyInvoice(), buyerName: 'C社' }).map((d) => d.id)).toEqual(['draft-invoice-v1', 'h-h1'])
  })
  it('起動時の移行: 旧版のキーは残し、2回目は何もしない', () => {
    const histRaw = JSON.stringify([hist()])
    ls.setItem(KEYS.history, histRaw)
    ls.setItem(DRAFT_PREFIX + 'invoice', JSON.stringify({ ...emptyInvoice(), buyerName: 'C社' }))
    expect(runMigrations()).toEqual({ from: 1, to: SCHEMA_VERSION, added: 2 })
    expect(loadDocs()).toHaveLength(2)
    expect(ls.getItem(KEYS.history)).toBe(histRaw)
    expect(ls.getItem(DRAFT_PREFIX + 'invoice')).not.toBeNull()
    expect(runMigrations()).toEqual({ from: 2, to: 2, added: 0 })
    expect(loadDocs()).toHaveLength(2)
  })
  it('版の記録が消えて再実行しても二重にならない', () => {
    ls.setItem(KEYS.history, JSON.stringify([hist()]))
    runMigrations()
    ls.removeItem(KEYS.schema)
    expect(runMigrations().added).toBe(0)
    expect(loadDocs()).toHaveLength(1)
  })
  it('壊れた履歴でも移行は止まらない', () => {
    ls.setItem(KEYS.history, '{broken')
    expect(runMigrations()).toMatchObject({ to: 2, added: 0 })
  })
  it('保存に失敗したら版を進めない', () => {
    ls.setItem(KEYS.history, JSON.stringify([hist()]))
    ls.failOnSet = true
    expect(runMigrations().to).toBe(1)
  })
  it('データが無い初回も版だけ進める', () => {
    expect(runMigrations()).toEqual({ from: 1, to: 2, added: 0 })
  })
})

describe('バックアップ v1 / v2', () => {
  it('v1 のバックアップを読むと書類一覧を作る', () => {
    const v1 = { app: 'freelance-docs', version: 1, exportedAt: '2026-11-30T00:00:00Z', profile: { name: '', registrationNumber: '', address: '', bankInfo: '' }, parties: [], items: [], history: [hist()], drafts: {} }
    expect(importBackup(JSON.stringify(v1))).toEqual({ ok: true })
    expect(loadDocs().map((d) => d.id)).toEqual(['h-h1'])
    expect(ls.getItem(KEYS.schema)).toBe(String(SCHEMA_VERSION))
  })
  it('v2 は書類と設定を含めて往復できる', () => {
    ls.setItem(KEYS.history, JSON.stringify([hist()]))
    runMigrations()
    const b = exportBackup()
    expect(b.version).toBe(2)
    expect(b.docs).toHaveLength(1)
    ls.clear()
    expect(importBackup(JSON.stringify(b))).toEqual({ ok: true })
    expect(loadDocs()).toHaveLength(1)
  })
})
