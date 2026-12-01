/**
 * 書類番号の自動採番。パターンの記号:
 *   {YYYY} 西暦4桁 / {YY} 下2桁 / {MM} 月 / {DD} 日 / {N…} 連番（N の数で桁数。{NNN} → 001）
 * 年や月を含むパターンでは、その期間ごとに連番が 1 から始まる（既存の番号から最大値を探して +1）。
 */
import { parseIso } from './dates'

export const DEFAULT_PATTERNS = {
  quote: 'Q-{YYYY}{MM}-{NNN}',
  order: 'PO-{YYYY}{MM}-{NNN}',
  delivery: 'D-{YYYY}{MM}-{NNN}',
  invoice: 'INV-{YYYY}{MM}-{NNN}',
  receipt: 'R-{YYYY}{MM}-{NNN}',
  contract: 'C-{YYYY}-{NN}',
} as const

const TOKEN = /\{(YYYY|YY|MM|DD|N+)\}/g
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export function isValidPattern(p: string): boolean {
  return /\{N+\}/.test(p) && (p.match(/\{N+\}/g) ?? []).length === 1 && p.length <= 40
}

function dateParts(date: string) {
  const { y, m, d } = parseIso(date)
  return { YYYY: String(y), YY: String(y).slice(-2), MM: String(m).padStart(2, '0'), DD: String(d).padStart(2, '0') }
}

export function formatNumber(pattern: string, date: string, seq: number): string {
  const parts = dateParts(date)
  return pattern.replace(TOKEN, (_, t: string) => (t.startsWith('N') ? String(seq).padStart(t.length, '0') : parts[t as keyof typeof parts]))
}

/** パターンと日付から、既存の番号のうち同じ期間のものに一致する正規表現 */
export function patternRegex(pattern: string, date: string): RegExp {
  const parts = dateParts(date)
  let re = ''
  let last = 0
  for (const m of pattern.matchAll(TOKEN)) {
    re += escapeRe(pattern.slice(last, m.index))
    const t = m[1]
    re += t.startsWith('N') ? '(\\d+)' : escapeRe(parts[t as keyof typeof parts])
    last = m.index! + m[0].length
  }
  re += escapeRe(pattern.slice(last))
  return new RegExp(`^${re}$`)
}

/** 次の番号。既存の番号（同じ種類の書類）から同じ期間の最大の連番を探して +1 */
export function nextNumber(pattern: string, date: string, existing: string[]): string {
  if (!isValidPattern(pattern)) pattern = `${pattern}-{NNN}`
  const re = patternRegex(pattern, date)
  let max = 0
  for (const n of existing) {
    const m = re.exec(n.trim())
    if (m) max = Math.max(max, Number(m[1]))
  }
  return formatNumber(pattern, date, max + 1)
}
