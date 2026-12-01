import { describe, expect, it } from 'vitest'
import { judgeRelief, type ReliefInput } from './relief'

const base = (over: Partial<ReliefInput> = {}): ReliefInput => ({
  entity: 'individual',
  periodStart: '2026-01-01',
  periodEnd: '2026-12-31',
  registered: true,
  baseSales: 8_000_000,
  specifiedPeriodOver: false,
  excluded: false,
  ...over,
})
const year = (y: number) => ({ periodStart: `${y}-01-01`, periodEnd: `${y}-12-31` })

describe('judgeRelief', () => {
  it('T-L1 個人2026年は2割', () => expect(judgeRelief(base({ outputTax: 500_000 }))).toMatchObject({ result: 'two', payable: 100_000 }))
  it('T-L2 個人2027年は3割', () => expect(judgeRelief(base({ ...year(2027), outputTax: 500_000 }))).toMatchObject({ result: 'three', payable: 150_000 }))
  it('T-L3 個人2028年は3割', () => expect(judgeRelief(base(year(2028))).result).toBe('three'))
  it('T-L4 個人2029年は対象外', () => expect(judgeRelief(base(year(2029))).result).toBe('none'))
  it('T-L5 法人で2026/9以前を含む', () =>
    expect(judgeRelief(base({ entity: 'corporation', periodStart: '2026-04-01', periodEnd: '2027-03-31' })).result).toBe('two'))
  it('T-L6 法人2026/10以降', () => {
    const r = judgeRelief(base({ entity: 'corporation', periodStart: '2026-10-01', periodEnd: '2027-09-30' }))
    expect(r.result).toBe('none')
    expect(r.reasons.join()).toContain('法人')
  })
  it('T-L7 法人2027年', () => expect(judgeRelief(base({ entity: 'corporation', ...year(2027) })).result).toBe('none'))
  it('T-L8 基準期間1,000万円ちょうど', () => expect(judgeRelief(base({ baseSales: 10_000_000 })).result).toBe('two'))
  it('T-L9 基準期間1,000万円超', () => expect(judgeRelief(base({ baseSales: 10_000_001 })).result).toBe('none'))
  it('T-L10 登録なし', () => expect(judgeRelief(base({ registered: false })).result).toBe('none'))
  it('T-L11 特定期間で制限', () => expect(judgeRelief(base({ specifiedPeriodOver: true })).result).toBe('none'))
  it('T-L12 除外事由', () => expect(judgeRelief(base({ excluded: true })).result).toBe('none'))
  it('T-L13 2023年は注記つき2割', () => {
    const r = judgeRelief(base(year(2023)))
    expect(r.result).toBe('two')
    expect(r.notes.join()).toContain('2023年9月30日以前')
  })
  it('T-L14 2022年', () => expect(judgeRelief(base(year(2022))).result).toBe('none'))
  it('T-L15 端数切り捨て', () => expect(judgeRelief(base({ outputTax: 333_333 })).payable).toBe(66_666))
  it('T-L16 日付の誤り', () => {
    expect(() => judgeRelief(base({ periodStart: '2026-12-31', periodEnd: '2026-01-01' }))).toThrow()
    expect(() => judgeRelief(base({ periodStart: '2026-13-01' }))).toThrow()
  })
  it('売上税額なしなら納付額なし・理由と注記は必ずある', () => {
    const r = judgeRelief(base())
    expect(r.payable).toBeUndefined()
    expect(r.reasons.length).toBeGreaterThan(0)
    expect(r.notes.length).toBeGreaterThan(0)
  })
  it('基準期間の金額が不正なら例外', () => expect(() => judgeRelief(base({ baseSales: Number.NaN }))).toThrow())
})
