import { PageTitle } from '../components/PageTitle'
import { useState } from 'react'
import { INVOICE_KOHYO_URL, REGISTRATION_META } from '../config/rules'
import { SourceNote } from '../components/SourceNote'
import { checkRegistrationNumber } from '../lib/registrationNumber'

const CLASS = { empty: 'info', 'bad-format': 'error', 'checkdigit-ok': 'ok', 'checkdigit-ng': 'warning' } as const
const TITLE = {
  empty: '未入力',
  'bad-format': '形式が違います',
  'checkdigit-ok': '形式とチェックデジットは正しい番号です',
  'checkdigit-ng': 'チェックデジットが一致しません（要確認）',
} as const

/** 登録番号（T+13桁）の形式とチェックデジットを確かめる。照会はしない */
export function RegNumberPage() {
  const [value, setValue] = useState('')
  const r = checkRegistrationNumber(value)
  return (
    <div className="page page--narrow">
      <PageTitle>登録番号チェック</PageTitle>
      <p className="lead">
        適格請求書発行事業者の登録番号（「T」＋13桁）の形式と、法人番号のチェックデジットを確かめます。全角・ハイフン・空白まじりでも入力できます。
      </p>
      <div className="card">
        <div className="field" id="f-regnum">
          <label htmlFor="regnum">登録番号</label>
          <input
            id="regnum"
            inputMode="text"
            autoComplete="off"
            placeholder="例: T7000012050002"
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
        </div>
        <div className={`result result--${CLASS[r.status]}`} aria-live="polite">
          <p className="result__title">{TITLE[r.status]}</p>
          {r.status !== 'empty' && (
            <>
              <p>{r.message}</p>
              {r.normalized && <p className="muted small">判定に使った値: {r.normalized}</p>}
            </>
          )}
        </div>
        <p className="note">
          このツールは番号の<strong>形式だけ</strong>を確かめます。実在するか・登録が有効かは、国税庁の
          <a href={INVOICE_KOHYO_URL} target="_blank" rel="noopener noreferrer">
            適格請求書発行事業者公表サイト
          </a>
          で確認してください（このツールから照会はしません）。
        </p>
      </div>
      <section className="card">
        <h2>チェックの仕組み</h2>
        <ul className="plain">
          <li>法人の登録番号は「T＋法人番号（13桁）」です。法人番号の先頭1桁は残り12桁から計算する検査用数字です。</li>
          <li>計算式: 9 −（12桁を下の桁から数えて、奇数桁×1・偶数桁×2 の合計を 9 で割った余り）。</li>
          <li>個人事業者の登録番号はマイナンバーではない13桁の番号です。同じ式が使われるかは国税庁の資料で確認できていないため、不一致は「エラー」ではなく「要確認」としています。</li>
        </ul>
      </section>
      <SourceNote meta={REGISTRATION_META} />
    </div>
  )
}
