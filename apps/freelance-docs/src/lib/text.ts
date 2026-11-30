/** 全角英数字を半角に、各種ハイフン・空白を除去する */
export function normalizeAscii(input: string): string {
  return input
    .replace(/[Ａ-Ｚａ-ｚ０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[\s　\-‐‑‒–—―ー−－]/g, '')
}

export function formatYen(n: number): string {
  return `${Math.trunc(n).toLocaleString('ja-JP')}円`
}

/** YYYY-MM-DD を「2026年11月30日」に */
export function formatDateJa(iso: string | undefined): string {
  if (!iso) return ''
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!m) return iso
  return `${Number(m[1])}年${Number(m[2])}月${Number(m[3])}日`
}

/** YYYY-MM-DD 同士の日数差（b - a）。タイムゾーンの影響を受けないよう UTC で計算 */
export function daysBetween(a: string, b: string): number {
  const toUtc = (s: string) => {
    const [y, m, d] = s.split('-').map(Number)
    return Date.UTC(y, m - 1, d)
  }
  return Math.round((toUtc(b) - toUtc(a)) / 86_400_000)
}

export function isIsoDate(s: string | undefined): s is string {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const [y, m, d] = s.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d))
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d
}

export type Rounding = 'floor' | 'round' | 'ceil'

/** 浮動小数の誤差（例: 99.99999999）を吸収してから円未満を丸める */
export function roundYen(x: number, mode: Rounding): number {
  const v = Math.round(x * 1e6) / 1e6
  if (mode === 'floor') return Math.floor(v)
  if (mode === 'ceil') return Math.ceil(v)
  return Math.round(v)
}
