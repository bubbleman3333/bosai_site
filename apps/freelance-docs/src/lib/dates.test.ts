import { describe, expect, it } from 'vitest'
import { addDays, addMonths, autumnalEquinox, holidayName, holidaysOf, isBankHoliday, lastDayOfMonth, shiftBusinessDay, todayIso, vernalEquinox, weekday } from './dates'

describe('日付の基本', () => {
  it('月末日（うるう年を含む）', () => {
    expect(lastDayOfMonth(2028, 2)).toBe(29)
    expect(lastDayOfMonth(2027, 2)).toBe(28)
    expect(lastDayOfMonth(2026, 4)).toBe(30)
    expect(lastDayOfMonth(2026, 12)).toBe(31)
  })
  it('日を足す（年またぎ・負の数）', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
    expect(addDays('2026-11-01', 59)).toBe('2026-12-30')
  })
  it('月を足すと月末にそろえる', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28')
    expect(addMonths('2026-11-30', 3)).toBe('2027-02-28')
    expect(addMonths('2026-05-15', -6)).toBe('2025-11-15')
  })
  it('曜日', () => {
    expect(weekday('2026-12-01')).toBe(2) // 火
    expect(weekday('2027-01-03')).toBe(0)
  })
  it('今日（端末の時刻）', () => {
    expect(todayIso(new Date(2026, 11, 1, 23, 59))).toBe('2026-12-01')
  })
})

describe('祝日', () => {
  it('春分・秋分（国立天文台の公表値と一致）', () => {
    expect(vernalEquinox(2026)).toBe(20)
    expect(autumnalEquinox(2026)).toBe(23)
    expect(vernalEquinox(2027)).toBe(21)
    expect(autumnalEquinox(2027)).toBe(23)
    expect(autumnalEquinox(2028)).toBe(22)
  })
  it('2026年の祝日（振替休日・国民の休日を含む）', () => {
    const h = holidaysOf(2026)
    expect(h.get('2026-01-12')).toBe('成人の日')
    expect(h.get('2026-05-06')).toBe('振替休日') // 5/3 が日曜
    expect(h.get('2026-07-20')).toBe('海の日')
    expect(h.get('2026-09-21')).toBe('敬老の日')
    expect(h.get('2026-09-22')).toBe('国民の休日')
    expect(h.get('2026-09-23')).toBe('秋分の日')
    expect(h.get('2026-10-12')).toBe('スポーツの日')
    expect(h.get('2026-11-23')).toBe('勤労感謝の日')
    expect(h.size).toBe(18)
  })
  it('2027年の振替休日', () => {
    expect(holidayName('2027-03-22')).toBe('振替休日') // 春分の日 3/21 が日曜
    expect(holidayName('2027-03-23')).toBeUndefined()
  })
  it('銀行休業日（土日・祝日・年末年始）', () => {
    expect(isBankHoliday('2026-12-31')).toBe(true)
    expect(isBankHoliday('2027-01-04')).toBe(false)
    expect(isBankHoliday('2026-12-05')).toBe(true) // 土
    expect(isBankHoliday('2026-11-23')).toBe(true)
    expect(isBankHoliday('2026-11-24')).toBe(false)
  })
  it('営業日へずらす', () => {
    expect(shiftBusinessDay('2027-01-31', 'before')).toBe('2027-01-29') // 日曜 → 金曜
    expect(shiftBusinessDay('2027-01-31', 'after')).toBe('2027-02-01')
    expect(shiftBusinessDay('2026-12-31', 'after')).toBe('2027-01-04')
    expect(shiftBusinessDay('2026-12-31', 'before')).toBe('2026-12-30')
    expect(shiftBusinessDay('2026-12-31', 'none')).toBe('2026-12-31')
    expect(shiftBusinessDay('2026-05-04', 'after')).toBe('2026-05-07') // 5/4〜5/6 が休み
  })
})
