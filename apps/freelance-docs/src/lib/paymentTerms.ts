/**
 * 支払条件（「月末締め翌月末払い」など）から支払期日を計算する。
 */
import { addDays, lastDayOfMonth, parseIso, shiftBusinessDay, toIso, type HolidayShift } from './dates'
import { isIsoDate } from './text'

/** 月末を表す日 */
export const END = 31

export type PaymentRule =
  | { type: 'closing'; closingDay: number; monthOffset: number; payDay: number }
  | { type: 'days'; days: number }

export interface PaymentTermPreset {
  id: string
  label: string
  rule: PaymentRule
  /** 起算日: 取引日（締め）か、請求日か */
  from: 'transaction' | 'issue'
}

const dayLabel = (d: number) => (d >= END ? '末' : `${d}日`)

export function ruleLabel(rule: PaymentRule): string {
  if (rule.type === 'days') return `${rule.days}日後`
  const month = rule.monthOffset === 0 ? '当月' : rule.monthOffset === 1 ? '翌月' : rule.monthOffset === 2 ? '翌々月' : `${rule.monthOffset}か月後の`
  return `${rule.closingDay >= END ? '月末' : `${rule.closingDay}日`}締め${month}${dayLabel(rule.payDay)}払い`
}

export const PAYMENT_TERMS: PaymentTermPreset[] = [
  { id: 'end-1-end', label: '月末締め翌月末払い', rule: { type: 'closing', closingDay: END, monthOffset: 1, payDay: END }, from: 'transaction' },
  { id: 'end-1-10', label: '月末締め翌月10日払い', rule: { type: 'closing', closingDay: END, monthOffset: 1, payDay: 10 }, from: 'transaction' },
  { id: 'end-1-15', label: '月末締め翌月15日払い', rule: { type: 'closing', closingDay: END, monthOffset: 1, payDay: 15 }, from: 'transaction' },
  { id: 'end-1-20', label: '月末締め翌月20日払い', rule: { type: 'closing', closingDay: END, monthOffset: 1, payDay: 20 }, from: 'transaction' },
  { id: 'end-1-25', label: '月末締め翌月25日払い', rule: { type: 'closing', closingDay: END, monthOffset: 1, payDay: 25 }, from: 'transaction' },
  { id: 'end-2-end', label: '月末締め翌々月末払い', rule: { type: 'closing', closingDay: END, monthOffset: 2, payDay: END }, from: 'transaction' },
  { id: 'end-2-10', label: '月末締め翌々月10日払い', rule: { type: 'closing', closingDay: END, monthOffset: 2, payDay: 10 }, from: 'transaction' },
  { id: '15-1-end', label: '15日締め翌月末払い', rule: { type: 'closing', closingDay: 15, monthOffset: 1, payDay: END }, from: 'transaction' },
  { id: '20-1-end', label: '20日締め翌月末払い', rule: { type: 'closing', closingDay: 20, monthOffset: 1, payDay: END }, from: 'transaction' },
  { id: '20-1-10', label: '20日締め翌月10日払い', rule: { type: 'closing', closingDay: 20, monthOffset: 1, payDay: 10 }, from: 'transaction' },
  { id: '25-1-end', label: '25日締め翌月末払い', rule: { type: 'closing', closingDay: 25, monthOffset: 1, payDay: END }, from: 'transaction' },
  { id: 'issue-7', label: '請求日から7日後', rule: { type: 'days', days: 7 }, from: 'issue' },
  { id: 'issue-14', label: '請求日から14日後', rule: { type: 'days', days: 14 }, from: 'issue' },
  { id: 'issue-30', label: '請求日から30日後', rule: { type: 'days', days: 30 }, from: 'issue' },
  { id: 'issue-end-1', label: '請求日の翌月末', rule: { type: 'closing', closingDay: END, monthOffset: 1, payDay: END }, from: 'issue' },
]

export const findTerm = (id: string | undefined) => PAYMENT_TERMS.find((t) => t.id === id)

/**
 * 締め日・支払日のルールで期日を計算する。
 * 取引日が締め日以前ならその月の締め、後なら翌月の締めに入る。支払日が月末を超えるときは月末。
 */
export function applyRule(base: string, rule: PaymentRule): string {
  if (rule.type === 'days') return addDays(base, rule.days)
  const { y, m, d } = parseIso(base)
  const closeDay = Math.min(rule.closingDay, lastDayOfMonth(y, m))
  let cm = m + (d > closeDay ? 1 : 0)
  let cy = y
  if (cm > 12) {
    cm -= 12
    cy += 1
  }
  const first = new Date(Date.UTC(cy, cm - 1 + rule.monthOffset, 1))
  const py = first.getUTCFullYear()
  const pm = first.getUTCMonth() + 1
  return toIso(py, pm, Math.min(rule.payDay, lastDayOfMonth(py, pm)))
}

export interface DueDateInput {
  termId: string
  issueDate: string
  transactionDate: string
  transactionDateEnd?: string
  shift?: HolidayShift
}

/** 支払条件と書類の日付から期日を求める。計算できないときは '' */
export function calcDueDate(i: DueDateInput): string {
  const t = findTerm(i.termId)
  if (!t) return ''
  const txBase = isIsoDate(i.transactionDateEnd) ? i.transactionDateEnd : i.transactionDate
  const base = t.from === 'issue' ? (isIsoDate(i.issueDate) ? i.issueDate : txBase) : isIsoDate(txBase) ? txBase : i.issueDate
  if (!isIsoDate(base)) return ''
  return shiftBusinessDay(applyRule(base, t.rule), i.shift ?? 'none')
}

/** フリーランス法の上限（給付を受領した日から起算して60日以内。初日を算入） */
export const freelanceLimit = (received: string) => (isIsoDate(received) ? addDays(received, 59) : '')
