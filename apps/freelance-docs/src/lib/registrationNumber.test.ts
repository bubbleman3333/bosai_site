import { describe, expect, it } from 'vitest'
import { checkRegistrationNumber, computeCheckDigit, isValidCorporateNumber } from './registrationNumber'

describe('法人番号のチェックデジット', () => {
  it('T-R1 国税庁の計算例', () => expect(computeCheckDigit('700110005901')).toBe(8))
  it('T-R2 国税庁の法人番号', () => expect(computeCheckDigit('000012050002')).toBe(7))
  it('T-R3 0 にならない', () => expect(computeCheckDigit('000000000000')).toBe(9))
  it('T-R4 実在する法人番号', () => {
    for (const n of ['8700110005901', '7000012050002', '8000012010038', '3000012010001', '2000012010019']) {
      expect(isValidCorporateNumber(n), n).toBe(true)
    }
  })
  it('T-R5 1桁違い', () => expect(isValidCorporateNumber('7000012050003')).toBe(false))
  it('T-R6 でたらめな番号', () => {
    expect(isValidCorporateNumber('1234567890123')).toBe(false)
    expect(computeCheckDigit('234567890123')).toBe(9)
  })
  it('T-R7 桁数違い・数字以外', () => {
    expect(isValidCorporateNumber('700001205000')).toBe(false)
    expect(isValidCorporateNumber('70000120500O2')).toBe(false)
  })
  it('T-R8 基礎番号が12桁でなければ例外', () => expect(() => computeCheckDigit('12345')).toThrow())
})

describe('checkRegistrationNumber', () => {
  const ok = { status: 'checkdigit-ok', ok: true, normalized: 'T7000012050002' }
  it('T-R9 正しい番号', () => expect(checkRegistrationNumber('T7000012050002')).toMatchObject(ok))
  it('T-R10 全角・小文字・ハイフン・空白を正規化', () => {
    for (const s of ['ｔ７０００−０１２０−５０００２', 't 7000 0120 50002', 'T-7000012050002']) {
      expect(checkRegistrationNumber(s), s).toMatchObject(ok)
    }
  })
  it('T-R11 未入力', () => {
    expect(checkRegistrationNumber('').status).toBe('empty')
    expect(checkRegistrationNumber('   ').status).toBe('empty')
  })
  it('T-R12 T がない', () => {
    const r = checkRegistrationNumber('7000012050002')
    expect(r.status).toBe('bad-format')
    expect(r.message).toContain('先頭は「T」')
  })
  it('T-R13 12桁', () => {
    const r = checkRegistrationNumber('T700001205000')
    expect(r.status).toBe('bad-format')
    expect(r.message).toContain('12桁')
  })
  it('T-R14 チェックデジット不一致は警告扱い', () => {
    const r = checkRegistrationNumber('T1234567890123')
    expect(r.status).toBe('checkdigit-ng')
    expect(r.ok).toBe(false)
    expect(r.message).toContain('9')
    expect(r.message).toContain('個人事業者')
  })
})
