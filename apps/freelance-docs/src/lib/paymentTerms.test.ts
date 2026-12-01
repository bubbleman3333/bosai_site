import { describe, expect, it } from 'vitest'
import { END, PAYMENT_TERMS, applyRule, calcDueDate, findTerm, freelanceLimit, ruleLabel } from './paymentTerms'

const closing = (closingDay: number, monthOffset: number, payDay: number) => ({ type: 'closing' as const, closingDay, monthOffset, payDay })

describe('締め日と支払日', () => {
  it('月末締め翌月末払い', () => {
    expect(applyRule('2026-11-01', closing(END, 1, END))).toBe('2026-12-31')
    expect(applyRule('2026-11-30', closing(END, 1, END))).toBe('2026-12-31')
    expect(applyRule('2026-12-15', closing(END, 1, END))).toBe('2027-01-31')
    expect(applyRule('2027-01-20', closing(END, 1, END))).toBe('2027-02-28')
    expect(applyRule('2028-01-20', closing(END, 1, END))).toBe('2028-02-29')
  })
  it('20日締め: 20日までは当月締め、21日からは翌月締め', () => {
    expect(applyRule('2026-11-20', closing(20, 1, END))).toBe('2026-12-31')
    expect(applyRule('2026-11-21', closing(20, 1, END))).toBe('2027-01-31')
    expect(applyRule('2026-12-21', closing(20, 1, 10))).toBe('2027-02-10')
  })
  it('翌々月払い', () => {
    expect(applyRule('2026-11-10', closing(END, 2, END))).toBe('2027-01-31')
    expect(applyRule('2026-12-10', closing(END, 2, 10))).toBe('2027-02-10')
  })
  it('支払日が月の日数を超えるときは月末', () => {
    expect(applyRule('2027-01-05', closing(END, 1, 30))).toBe('2027-02-28')
  })
  it('日数指定', () => {
    expect(applyRule('2026-12-20', { type: 'days', days: 30 })).toBe('2027-01-19')
  })
  it('表示名', () => {
    expect(ruleLabel(closing(END, 1, END))).toBe('月末締め翌月末払い')
    expect(ruleLabel(closing(20, 2, 10))).toBe('20日締め翌々月10日払い')
    expect(ruleLabel(closing(15, 0, 25))).toBe('15日締め当月25日払い')
    expect(ruleLabel(closing(END, 3, END))).toBe('月末締め3か月後の末払い')
    expect(ruleLabel({ type: 'days', days: 14 })).toBe('14日後')
    for (const t of PAYMENT_TERMS.filter((x) => x.from === 'transaction')) expect(t.label).toBe(ruleLabel(t.rule))
  })
})

describe('支払期日の自動計算', () => {
  it('取引日（期間の終わり）を起算にする', () => {
    expect(calcDueDate({ termId: 'end-1-end', issueDate: '2026-12-01', transactionDate: '2026-11-01', transactionDateEnd: '2026-11-30' })).toBe('2026-12-31')
    expect(calcDueDate({ termId: '20-1-end', issueDate: '2026-12-01', transactionDate: '2026-11-25' })).toBe('2027-01-31')
  })
  it('取引日が無ければ請求日', () => {
    expect(calcDueDate({ termId: 'end-1-end', issueDate: '2026-12-01', transactionDate: '' })).toBe('2027-01-31')
  })
  it('請求日起算', () => {
    expect(calcDueDate({ termId: 'issue-14', issueDate: '2026-12-01', transactionDate: '2026-11-01' })).toBe('2026-12-15')
    expect(calcDueDate({ termId: 'issue-end-1', issueDate: '2026-12-01', transactionDate: '2026-11-01' })).toBe('2027-01-31')
    expect(calcDueDate({ termId: 'issue-7', issueDate: '', transactionDate: '2026-11-01' })).toBe('2026-11-08')
  })
  it('銀行休業日をずらす', () => {
    // 2027-01-31 は日曜
    expect(calcDueDate({ termId: 'end-1-end', issueDate: '', transactionDate: '2026-12-10', shift: 'before' })).toBe('2027-01-29')
    expect(calcDueDate({ termId: 'end-1-end', issueDate: '', transactionDate: '2026-12-10', shift: 'after' })).toBe('2027-02-01')
  })
  it('計算できないときは空', () => {
    expect(calcDueDate({ termId: '', issueDate: '2026-12-01', transactionDate: '' })).toBe('')
    expect(calcDueDate({ termId: 'end-1-end', issueDate: '', transactionDate: '' })).toBe('')
    expect(findTerm('nope')).toBeUndefined()
  })
  it('フリーランス法の60日（初日算入）', () => {
    expect(freelanceLimit('2026-11-01')).toBe('2026-12-30')
    expect(freelanceLimit('')).toBe('')
  })
})
