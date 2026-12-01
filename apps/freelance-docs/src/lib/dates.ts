/**
 * 日付の計算（YYYY-MM-DD の文字列で扱い、タイムゾーンの影響を受けないよう UTC で計算する）。
 * 祝日は「国民の祝日に関する法律」の規則から計算する（2024年以降を想定。特例の移動は含まない）。
 */
import { isIsoDate } from './text'

const pad = (n: number) => String(n).padStart(2, '0')
export const toIso = (y: number, m: number, d: number) => {
  const dt = new Date(Date.UTC(y, m - 1, d))
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`
}
export const parseIso = (s: string) => {
  const [y, m, d] = s.split('-').map(Number)
  return { y, m, d }
}
export const lastDayOfMonth = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate()
export const addDays = (s: string, n: number) => {
  const { y, m, d } = parseIso(s)
  return toIso(y, m, d + n)
}
/** 月を足す。日が月末を超えるときは月末にそろえる */
export const addMonths = (s: string, n: number) => {
  const { y, m, d } = parseIso(s)
  const first = new Date(Date.UTC(y, m - 1 + n, 1))
  const ny = first.getUTCFullYear()
  const nm = first.getUTCMonth() + 1
  return toIso(ny, nm, Math.min(d, lastDayOfMonth(ny, nm)))
}
/** 0=日 … 6=土 */
export const weekday = (s: string) => {
  const { y, m, d } = parseIso(s)
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay()
}
/** その日の地方時刻（端末の時刻）での今日 */
export const todayIso = (now = new Date()) => toIso(now.getFullYear(), now.getMonth() + 1, now.getDate())

/** n 回目の月曜日 */
const nthMonday = (y: number, m: number, n: number) => {
  const first = weekday(toIso(y, m, 1))
  const offset = (8 - first) % 7
  return 1 + offset + (n - 1) * 7
}
/** 春分日・秋分日（1980〜2099年に使われる近似式） */
export const vernalEquinox = (y: number) => Math.floor(20.8431 + 0.242194 * (y - 1980) - Math.floor((y - 1980) / 4))
export const autumnalEquinox = (y: number) => Math.floor(23.2488 + 0.242194 * (y - 1980) - Math.floor((y - 1980) / 4))

const cache = new Map<number, Map<string, string>>()

/** その年の祝日（振替休日・国民の休日を含む）。日付 → 名前 */
export function holidaysOf(y: number): Map<string, string> {
  const hit = cache.get(y)
  if (hit) return hit
  const base: [number, number, string][] = [
    [1, 1, '元日'],
    [1, nthMonday(y, 1, 2), '成人の日'],
    [2, 11, '建国記念の日'],
    [2, 23, '天皇誕生日'],
    [3, vernalEquinox(y), '春分の日'],
    [4, 29, '昭和の日'],
    [5, 3, '憲法記念日'],
    [5, 4, 'みどりの日'],
    [5, 5, 'こどもの日'],
    [7, nthMonday(y, 7, 3), '海の日'],
    [8, 11, '山の日'],
    [9, nthMonday(y, 9, 3), '敬老の日'],
    [9, autumnalEquinox(y), '秋分の日'],
    [10, nthMonday(y, 10, 2), 'スポーツの日'],
    [11, 3, '文化の日'],
    [11, 23, '勤労感謝の日'],
  ]
  const map = new Map<string, string>()
  for (const [m, d, name] of base) map.set(toIso(y, m, d), name)
  // 振替休日: 祝日が日曜日なら、その後の最初の祝日でない日
  for (const [day] of [...map]) {
    if (weekday(day) !== 0) continue
    let next = addDays(day, 1)
    while (map.has(next)) next = addDays(next, 1)
    map.set(next, '振替休日')
  }
  // 国民の休日: 前日と翌日が祝日の平日
  for (const [day] of [...map]) {
    const mid = addDays(day, 1)
    if (!map.has(mid) && map.has(addDays(day, 2)) && weekday(mid) !== 0) map.set(mid, '国民の休日')
  }
  cache.set(y, map)
  return map
}

export const holidayName = (s: string) => holidaysOf(parseIso(s).y).get(s)

/** 銀行の休業日（土日・祝日・12月31日〜1月3日） */
export function isBankHoliday(s: string): boolean {
  const w = weekday(s)
  if (w === 0 || w === 6) return true
  const { m, d } = parseIso(s)
  if ((m === 12 && d === 31) || (m === 1 && d <= 3)) return true
  return holidayName(s) !== undefined
}

export type HolidayShift = 'none' | 'before' | 'after'
export const HOLIDAY_SHIFT: Record<HolidayShift, string> = {
  none: 'そのまま',
  before: '銀行休業日なら前の営業日',
  after: '銀行休業日なら次の営業日',
}

export function shiftBusinessDay(s: string, shift: HolidayShift): string {
  if (shift === 'none') return s
  let cur = s
  for (let i = 0; i < 20 && isBankHoliday(cur); i++) cur = addDays(cur, shift === 'before' ? -1 : 1)
  return cur
}

export { isIsoDate }
