import { normalizeAscii } from './text'

/**
 * 法人番号（13桁）のチェックデジットを計算する。
 *
 * 国税庁「法人番号のチェックデジットの計算方法」:
 *   チェックデジット = 9 − ( Σ(n=1..12) Pn × Qn  を 9 で割った余り )
 *   Pn: 基礎番号（12桁）の最下位の桁を1桁目としたときの n 桁目の数字
 *   Qn: n が奇数なら 1、偶数なら 2
 * 13桁の法人番号は「チェックデジット1桁 + 基礎番号12桁」の順に並ぶ。
 */
export function computeCheckDigit(base12: string): number {
  if (!/^\d{12}$/.test(base12)) throw new Error('基礎番号は12桁の数字で指定してください')
  let sum = 0
  for (let n = 1; n <= 12; n++) {
    const p = Number(base12[12 - n])
    const q = n % 2 === 1 ? 1 : 2
    sum += p * q
  }
  return 9 - (sum % 9)
}

export function isValidCorporateNumber(num13: string): boolean {
  if (!/^\d{13}$/.test(num13)) return false
  return computeCheckDigit(num13.slice(1)) === Number(num13[0])
}

export type RegistrationStatus =
  | 'empty'
  | 'bad-format'
  | 'checkdigit-ok'
  | 'checkdigit-ng'

export interface RegistrationResult {
  status: RegistrationStatus
  /** 正規化後の値（T + 13桁） */
  normalized: string
  message: string
  ok: boolean
}

/**
 * 適格請求書発行事業者の登録番号（T + 13桁）を検査する。
 * - 全角・小文字の t・ハイフン・空白は正規化してから判定
 * - 法人の登録番号は「T + 法人番号」なのでチェックデジットが合うはず
 * - 個人事業者の登録番号も法人番号と同じ体系の13桁（マイナンバーは使わない）
 *   ※個人事業者の番号に同じチェックデジット方式が使われるかは公表資料で確認できなかった。
 *     そのため不一致は「エラー」ではなく「要確認の警告」として扱う
 */
export function checkRegistrationNumber(input: string): RegistrationResult {
  const s = normalizeAscii(input ?? '').toUpperCase()
  if (s === '') {
    return { status: 'empty', normalized: '', ok: false, message: '登録番号が入力されていません' }
  }
  if (!/^T\d{13}$/.test(s)) {
    const digits = s.replace(/^T/, '')
    let detail = '「T」に続けて13桁の数字を入力してください'
    if (!s.startsWith('T')) detail = '先頭は「T」です。' + detail
    else if (/^\d+$/.test(digits)) detail = `数字が${digits.length}桁です。13桁必要です`
    return { status: 'bad-format', normalized: s, ok: false, message: `形式が正しくありません。${detail}` }
  }
  const num = s.slice(1)
  if (isValidCorporateNumber(num)) {
    return {
      status: 'checkdigit-ok',
      normalized: s,
      ok: true,
      message: '形式とチェックデジットは正しい番号です（登録の有無は公表サイトで確認してください）',
    }
  }
  const expected = computeCheckDigit(num.slice(1))
  return {
    status: 'checkdigit-ng',
    normalized: s,
    ok: false,
    message: `法人番号のチェックデジットと一致しません（先頭の数字が ${num[0]} ですが、計算上は ${expected} です）。法人の番号なら入力ミスです。個人事業者の番号に同じ方式が使われるかは国税庁の資料で確認できなかったため、公表サイトで確認してください`,
  }
}
