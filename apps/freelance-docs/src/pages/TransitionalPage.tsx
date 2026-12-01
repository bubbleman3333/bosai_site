import { PageTitle } from '../components/PageTitle'
import { useState } from 'react'
import {
  INVOICE_START,
  TAX_RATES,
  TRANSITIONAL_ANNUAL_CAP_NOTE,
  TRANSITIONAL_BOOKKEEPING_NOTE,
  TRANSITIONAL_META,
  TRANSITIONAL_PERIODS,
  TRANSITIONAL_TIMING_NOTE,
  type TaxRateKey,
} from '../config/rules'
import { SourceNote } from '../components/SourceNote'
import { TransitionalYear } from '../components/TransitionalYear'
import { formatDateJa, formatYen, isIsoDate } from '../lib/text'
import { calcTransitional } from '../lib/transitional'

const todayIso = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const LAST = TRANSITIONAL_PERIODS[TRANSITIONAL_PERIODS.length - 1]
const nextDay = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d + 1))
  return dt.toISOString().slice(0, 10)
}

/** 免税事業者等からの課税仕入れについて、経過措置で控除できる額を計算する */
export function TransitionalPage() {
  const [date, setDate] = useState(todayIso())
  const [amount, setAmount] = useState('110000')
  const [rate, setRate] = useState<TaxRateKey>('standard')
  const [mode, setMode] = useState<'single' | 'year'>('single')

  const amt = Number(amount.replace(/,/g, ''))
  let error = ''
  let result: ReturnType<typeof calcTransitional> | null = null
  if (!isIsoDate(date)) error = '取引日を入力してください。'
  else if (amount.trim() === '' || !Number.isFinite(amt) || amt < 0) error = '金額は0以上の半角数字で入力してください。'
  else result = calcTransitional({ date, amount: Math.floor(amt), rate })

  const phaseText =
    result?.phase === 'before-invoice'
      ? `インボイス制度の開始（${formatDateJa(INVOICE_START)}）より前の取引です。経過措置ではなく従来の方式で全額が控除の対象です。`
      : result?.phase === 'after'
        ? `経過措置の終了（${formatDateJa(LAST.to)}）より後の取引です。免税事業者等からの仕入れは控除できません。`
        : result
          ? `経過措置の期間内（${formatDateJa(result.period!.from)}〜${formatDateJa(result.period!.to)}）です。`
          : ''

  return (
    <div className="page page--narrow">
      <PageTitle>経過措置の計算機</PageTitle>
      <p className="lead">
        免税事業者など、登録番号のない相手からの仕入れについて、仕入税額控除できる額の目安を計算します。
      </p>
      <div className="seg" role="tablist" aria-label="計算の方法">
        <button type="button" role="tab" aria-selected={mode === 'single'} className="seg__btn" onClick={() => setMode('single')}>
          1件で計算
        </button>
        <button type="button" role="tab" aria-selected={mode === 'year'} className="seg__btn" onClick={() => setMode('year')}>
          年間でまとめて計算
        </button>
      </div>
      {mode === 'year' && <TransitionalYear />}
      <div className="card" hidden={mode !== 'single'}>
        <div className="grid-3">
          <div className="field">
            <label htmlFor="tx-date">取引日（課税仕入れの日）</label>
            <input id="tx-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="tx-amount">支払った金額（税込・円）</label>
            <input id="tx-amount" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="tx-rate">税率</label>
            <select id="tx-rate" value={rate} onChange={(e) => setRate(e.target.value as TaxRateKey)}>
              {Object.values(TAX_RATES).map((r) => (
                <option key={r.key} value={r.key}>
                  {r.label} {r.percent}%
                </option>
              ))}
            </select>
          </div>
        </div>
        {error && <p className="msg msg--error">{error}</p>}
        {result && (
          <div className="calc-result" aria-live="polite">
            <p className="calc-result__phase">{phaseText}</p>
            <p className="calc-result__big">
              控除できる額 <strong>{formatYen(result.deductible)}</strong>
              <span className="pill">{result.percent}%</span>
            </p>
            <table className="kv">
              <tbody>
                <tr>
                  <th>仕入税額相当額（{TAX_RATES[rate].percent}/{100 + TAX_RATES[rate].percent}）</th>
                  <td>{formatYen(result.fullTax)}</td>
                </tr>
                <tr>
                  <th>控除できる額（{result.percent}%）</th>
                  <td>{formatYen(result.deductible)}</td>
                </tr>
                <tr>
                  <th>控除できない額</th>
                  <td>{formatYen(result.nonDeductible)}</td>
                </tr>
                <tr>
                  <th>控除できる額のうち国税（消費税）分</th>
                  <td>{formatYen(result.deductibleNational)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>

      <section className="card">
        <h2>控除できる割合の期間表（令和8年度改正後）</h2>
        <table className="table">
          <thead>
            <tr>
              <th>課税仕入れの時期</th>
              <th>控除できる割合</th>
            </tr>
          </thead>
          <tbody>
            {TRANSITIONAL_PERIODS.map((p) => (
              <tr key={p.from} className={result?.period === p ? 'is-current' : undefined}>
                <td>
                  {formatDateJa(p.from)} 〜 {formatDateJa(p.to)}
                </td>
                <td>{p.percent}%</td>
              </tr>
            ))}
            <tr className={result?.phase === 'after' ? 'is-current' : undefined}>
              <td>{formatDateJa(nextDay(LAST.to))} 以後</td>
              <td>控除不可</td>
            </tr>
          </tbody>
        </table>
      </section>

      <section className="card">
        <h2>注意</h2>
        <ul className="plain">
          <li>{TRANSITIONAL_TIMING_NOTE}</li>
          <li>{TRANSITIONAL_ANNUAL_CAP_NOTE}（この計算機は上限を判定しません）</li>
          <li>{TRANSITIONAL_BOOKKEEPING_NOTE}</li>
          <li>表示額は1円未満を切り捨てた目安です。実際の端数処理は申告時の計算方法（積上げ・割戻し）によります。</li>
        </ul>
      </section>
      <SourceNote meta={TRANSITIONAL_META} />
    </div>
  )
}
