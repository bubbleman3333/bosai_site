import { beforeEach, describe, expect, it } from 'vitest'
import { installMemoryStorage, type MemoryStorage } from '../test/memoryStorage'
import { emptyBizDoc, normalizeBizDoc } from './bizdoc'
import { emptyContract } from './contract'
import { convertDoc, deleteDocs, duplicateDoc, getDoc, makeRecord, newBizDoc, putDoc, relatedDocs, setStatus, suggestNumber, summarize } from './docs'
import { emptyTerms } from './freelanceTerms'
import { emptyItem } from './invoice'
import { DOC_LIMIT, defaultSettings, loadDocs, saveDocs, saveSettings, type DocRecord } from './store'

let ls: MemoryStorage
beforeEach(() => {
  ls = installMemoryStorage()
})

const inv = (p = {}) => ({ ...emptyBizDoc('invoice'), buyerName: 'A社', issueDate: '2026-12-01', invoiceNumber: 'INV-202612-001', items: [{ ...emptyItem(), description: 'デザイン', unitPrice: '100000' }], ...p })

describe('要約', () => {
  it('請求書: 番号・相手・件名・期日・金額（源泉徴収後）', () => {
    expect(summarize('invoice', inv({ paymentDueDate: '2026-12-31', withholding: 'on' }))).toEqual({
      number: 'INV-202612-001',
      counterpart: 'A社',
      subject: 'デザイン',
      issueDate: '2026-12-01',
      dueDate: '2026-12-31',
      total: 110000 - 10210,
    })
  })
  it('見積書は有効期限、発注書は納期を期日に', () => {
    expect(summarize('quote', { ...inv(), kind: 'quote', validUntil: '2026-12-31', subject: '件名' })).toMatchObject({ dueDate: '2026-12-31', subject: '件名' })
    expect(summarize('order', { ...inv(), kind: 'order', deliveryDate: '2026-12-20' }).dueDate).toBe('2026-12-20')
    expect(summarize('receipt', { ...inv(), kind: 'receipt', paymentDueDate: '2026-12-20' }).dueDate).toBe('')
  })
  it('契約書・明示書', () => {
    expect(summarize('contract', { ...emptyContract(), clientName: '甲社', rewardAmount: '300,000', workDescription: 'サイト制作\n詳細', periodEnd: '2027-03-31' })).toMatchObject({
      counterpart: '甲社',
      total: 300000,
      subject: 'サイト制作',
      dueDate: '2027-03-31',
    })
    expect(summarize('contract', { ...emptyContract(), contractorName: '乙' }).counterpart).toBe('乙')
    expect(summarize('terms', { ...emptyTerms(), clientName: 'B社', rewardAmount: '50000', content: 'ロゴ' })).toMatchObject({ counterpart: 'B社', total: 50000, subject: 'ロゴ' })
  })
})

describe('保存・複製・変換・状態', () => {
  it('追加すると先頭に入り、更新で要約が付け直される', () => {
    const r = makeRecord('invoice', inv())
    expect(putDoc(r).ok).toBe(true)
    const r2 = makeRecord('quote', { ...inv(), kind: 'quote' })
    putDoc(r2)
    expect(loadDocs().map((d) => d.id)).toEqual([r2.id, r.id])
    putDoc({ ...r, data: inv({ buyerName: 'B社' }) })
    expect(getDoc(r.id)?.counterpart).toBe('B社')
    expect(loadDocs()).toHaveLength(2)
  })
  it('上限と保存失敗', () => {
    saveDocs(Array.from({ length: DOC_LIMIT }, (_, i) => ({ ...makeRecord('invoice', inv()), id: String(i) })))
    const r = putDoc(makeRecord('invoice', inv()))
    expect(r.ok).toBe(false)
    ls.clear()
    ls.failOnSet = true
    expect(putDoc(makeRecord('invoice', inv())).ok).toBe(false)
  })
  it('採番は同じ種類・同じ月の番号から', () => {
    const s = defaultSettings()
    const docs = [makeRecord('invoice', inv()), makeRecord('invoice', inv({ invoiceNumber: 'INV-202612-004' })), makeRecord('quote', { ...inv(), kind: 'quote', invoiceNumber: 'INV-202612-009' })]
    expect(suggestNumber('invoice', '2026-12-20', docs, s)).toBe('INV-202612-005')
    expect(suggestNumber('invoice', '2026-12-20', docs, s, docs[1].id)).toBe('INV-202612-002')
    expect(suggestNumber('quote', '2026-12-20', docs, { ...s, numbering: { quote: 'MT{NNNN}' } })).toBe('MT0001')
  })
  it('新しい書類は設定の既定値・採番・期日を使う', () => {
    const s = { ...defaultSettings(), template: 'modern' as const, color: 'wine' as const, paymentTerms: 'end-1-end' }
    const d = newBizDoc('invoice', [], s, '2026-12-10')
    expect(d).toMatchObject({ template: 'modern', color: 'wine', invoiceNumber: 'INV-202612-001', issueDate: '2026-12-10', transactionDate: '2026-12-10', paymentDueDate: '2027-01-31' })
    expect(newBizDoc('quote', [], s, '2026-12-10').validUntil).toBe('2027-01-09')
    expect(newBizDoc('quote', [], { ...s, autoNumber: false, quoteValidDays: 0 }, '2026-12-10')).toMatchObject({ invoiceNumber: '', validUntil: '' })
  })
  it('複製: 下書きで、日付と番号は新しく、複製元を覚える', () => {
    saveSettings(defaultSettings())
    const r = makeRecord('invoice', inv(), { status: 'paid' })
    putDoc(r)
    const d = duplicateDoc(r.id, '2026-12-15')
    expect(d.ok).toBe(true)
    if (!d.ok) return
    expect(d.record.status).toBe('draft')
    expect(d.record.sourceId).toBe(r.id)
    expect(d.record.number).toBe('INV-202612-002')
    expect(normalizeBizDoc(d.record.data, 'invoice').issueDate).toBe('2026-12-15')
    expect(duplicateDoc('none').ok).toBe(false)
    const c = makeRecord('contract', { ...emptyContract(), contractDate: '2026-01-01' })
    putDoc(c)
    const dc = duplicateDoc(c.id)
    expect(dc.ok && (dc.record.data as { contractDate: string }).contractDate).toBe('')
    const t = makeRecord('terms', emptyTerms())
    putDoc(t)
    expect(duplicateDoc(t.id).ok).toBe(true)
  })
  it('変換: 見積→請求（1クリックで中身を引き継ぐ）', () => {
    const q = makeRecord('quote', { ...inv(), kind: 'quote', invoiceNumber: 'Q-202612-001', subject: 'ロゴ' }, { status: 'accepted' })
    putDoc(q)
    const r = convertDoc(q.id, 'invoice', '2026-12-20')
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.record).toMatchObject({ kind: 'invoice', status: 'draft', sourceId: q.id, number: 'INV-202612-001', counterpart: 'A社', subject: 'ロゴ', total: 110000 })
    expect(convertDoc('none', 'invoice').ok).toBe(false)
    const t = makeRecord('terms', emptyTerms())
    putDoc(t)
    expect(convertDoc(t.id, 'invoice').ok).toBe(false)
  })
  it('関連する書類（見積→請求→領収）をたどる', () => {
    const q = makeRecord('quote', { ...inv(), kind: 'quote' })
    putDoc(q)
    const i = convertDoc(q.id, 'invoice')
    if (!i.ok) throw new Error()
    const r = convertDoc(i.record.id, 'receipt')
    if (!r.ok) throw new Error()
    const docs = loadDocs()
    expect(relatedDocs(r.record.id, docs).map((d) => d.kind)).toEqual(['quote', 'invoice', 'receipt'])
    expect(relatedDocs('none', docs)).toEqual([])
    // 循環しても止まる
    const a = { ...makeRecord('invoice', inv()), id: 'a', sourceId: 'b' } as DocRecord
    const b = { ...makeRecord('invoice', inv()), id: 'b', sourceId: 'a' } as DocRecord
    expect(relatedDocs('a', [a, b]).length).toBeGreaterThan(0)
  })
  it('状態: 入金済みにすると入金日、戻すと消える', () => {
    const r = makeRecord('invoice', inv(), { status: 'issued' })
    putDoc(r)
    const p = setStatus(r.id, 'paid', '2026-12-25')
    expect(p.ok && p.record.paidAt).toBe('2026-12-25')
    const back = setStatus(r.id, 'issued')
    expect(back.ok && back.record.paidAt).toBeUndefined()
    expect(setStatus('none', 'paid').ok).toBe(false)
  })
  it('まとめて削除', () => {
    const a = makeRecord('invoice', inv())
    const b = makeRecord('invoice', inv())
    putDoc(a)
    putDoc(b)
    deleteDocs([a.id])
    expect(loadDocs().map((d) => d.id)).toEqual([b.id])
  })
})
