import { beforeEach, describe, expect, it } from 'vitest'
import { installMemoryStorage } from '../test/memoryStorage'
import { normalizeBizDoc } from './bizdoc'
import { dueState } from './ledger'
import { installSample, sampleDocs } from './sample'
import { loadDocs, loadItems, loadParties, loadProfile, saveProfile } from './store'

beforeEach(() => {
  installMemoryStorage()
})

describe('サンプルデータ', () => {
  it('見積→請求のつながり、入金済み・期日間近・期日超過がそろう', () => {
    const docs = sampleDocs('2026-12-10')
    expect(docs.map((d) => `${d.kind}:${d.status}`)).toEqual(['quote:accepted', 'invoice:issued', 'invoice:paid', 'invoice:issued', 'contract:issued'])
    expect(docs[1].sourceId).toBe(docs[0].id)
    expect(docs.map((d) => dueState(d, '2026-12-10'))).toEqual(['none', 'soon', 'none', 'overdue', 'none'])
    expect(docs.every((d) => d.sample)).toBe(true)
    expect(normalizeBizDoc(docs[2].data, 'invoice').items.map((i) => i.rate)).toEqual(['standard', 'reduced', 'exempt'])
    expect(docs[2].paidAt).toBe('2026-11-28')
  })
  it('入れても既存のデータは消さず、2回入れても重ならない', () => {
    saveProfile({ name: '本人', registrationNumber: '', address: '', bankInfo: '' })
    expect(installSample('2026-12-10')).toBe(true)
    expect(installSample('2026-12-10')).toBe(true)
    expect(loadProfile().name).toBe('本人')
    expect(loadDocs()).toHaveLength(5)
    expect(loadParties()).toHaveLength(2)
    expect(loadItems()).toHaveLength(4)
  })
  it('自分の情報が空ならサンプルを入れる', () => {
    installSample()
    expect(loadProfile().registrationNumber).toBe('T7000012050002')
  })
})

describe('サンプルの番号', () => {
  it('同じ月の請求書でも番号が重ならない', () => {
    const docs = sampleDocs('2026-12-01')
    const nums = docs.filter((d) => d.kind === 'invoice').map((d) => d.number)
    expect(new Set(nums).size).toBe(nums.length)
  })
})
