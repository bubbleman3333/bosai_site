import { useState } from 'react'
import { TAX_RATES, TRANSITIONAL_CAP_ALLOCATION_NOTE, type TaxRateKey } from '../config/rules'
import { track } from '../lib/analytics'
import { downloadCsv } from '../lib/download'
import { formatYen } from '../lib/text'
import { calcTransitionalYear, transitionalYearToCsvRows } from '../lib/transitionalYear'

type Row = { date: string; amount: string; rate: TaxRateKey }

/** 同じ相手からの1課税期間の仕入れをまとめて計算する（年1億円上限つき） */
export function TransitionalYear() {
  const [periodStart, setStart] = useState('2027-01-01')
  const [periodEnd, setEnd] = useState('2027-12-31')
  const [rows, setRows] = useState<Row[]>([{ date: '', amount: '', rate: 'standard' }])
  const update = (i: number, patch: Partial<Row>) => setRows(rows.map((r, k) => (k === i ? { ...r, ...patch } : r)))

  let error = ''
  let res: ReturnType<typeof calcTransitionalYear> | null = null
  try {
    const filled = rows.filter((r) => r.date || r.amount)
    res = calcTransitionalYear({
      periodStart,
      periodEnd,
      rows: filled.map((r) => ({ date: r.date, amount: r.amount.trim() === '' ? Number.NaN : Number(r.amount.replace(/,/g, '')), rate: r.rate })),
    })
  } catch (e) {
    error = (e as Error).message
  }

  return (
    <div className="card" data-testid="year-calc">
      <p className="small">同じ相手（免税事業者等）からの、1つの課税期間の仕入れを入力します。</p>
      <div className="grid-2">
        <div className="field">
          <label htmlFor="yr-start">課税期間の開始日</label>
          <input id="yr-start" type="date" value={periodStart} onChange={(e) => setStart(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="yr-end">課税期間の終了日</label>
          <input id="yr-end" type="date" value={periodEnd} onChange={(e) => setEnd(e.target.value)} />
        </div>
      </div>
      <ol className="items">
        {rows.map((r, i) => (
          <li key={i} className="item year-row">
            <div className="field">
              <label htmlFor={`yr-date-${i}`}>取引日</label>
              <input id={`yr-date-${i}`} type="date" value={r.date} onChange={(e) => update(i, { date: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor={`yr-amount-${i}`}>税込金額</label>
              <input id={`yr-amount-${i}`} inputMode="numeric" value={r.amount} onChange={(e) => update(i, { amount: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor={`yr-rate-${i}`}>税率</label>
              <select id={`yr-rate-${i}`} value={r.rate} onChange={(e) => update(i, { rate: e.target.value as TaxRateKey })}>
                {Object.values(TAX_RATES).map((t) => (
                  <option key={t.key} value={t.key}>
                    {t.percent}%
                  </option>
                ))}
              </select>
            </div>
            <button type="button" className="btn btn--ghost btn--small" aria-label={`${i + 1}行目を削除`} onClick={() => setRows(rows.filter((_, k) => k !== i))}>
              削除
            </button>
          </li>
        ))}
      </ol>
      <button type="button" className="btn btn--secondary" onClick={() => setRows([...rows, { date: '', amount: '', rate: 'standard' }])}>
        ＋ 行を追加
      </button>
      {error && <p className="msg msg--error">{error}</p>}
      {res && (
        <div className="calc-result" aria-live="polite">
          <p className="calc-result__phase">
            年間上限: {res.cap === null ? 'なし（2024年9月30日以前に開始する課税期間）' : `${formatYen(res.cap)}（税込）`}
          </p>
          {res.warnings.map((w) => (
            <p key={w} className="msg msg--warning">
              {w}
            </p>
          ))}
          <div className="table-scroll">
            <table className="table">
              <thead>
                <tr>
                  <th>取引日</th>
                  <th className="num">税込金額</th>
                  <th className="num">対象外</th>
                  <th className="num">割合</th>
                  <th className="num">控除できる額</th>
                </tr>
              </thead>
              <tbody>
                {res.rows.map((r) => (
                  <tr key={r.index} className={r.excluded > 0 ? 'is-over' : !r.inPeriod ? 'is-muted' : undefined}>
                    <td>{r.date || '—'}</td>
                    <td className="num">{Number.isFinite(r.amount) ? formatYen(r.amount) : '—'}</td>
                    <td className="num">{r.inPeriod ? (r.excluded > 0 ? <strong>{formatYen(r.excluded)}（上限超過）</strong> : '0円') : '期間外'}</td>
                    <td className="num">{r.inPeriod ? `${r.percent}%` : ''}</td>
                    <td className="num">{r.inPeriod ? formatYen(r.deductible) : ''}</td>
                  </tr>
                ))}
                <tr className="is-total">
                  <td>合計</td>
                  <td className="num">{formatYen(res.totals.amount)}</td>
                  <td className="num">{formatYen(res.totals.excluded)}</td>
                  <td />
                  <td className="num" data-testid="year-total">
                    {formatYen(res.totals.deductible)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <button
            type="button"
            className="btn btn--secondary"
            onClick={() => {
              track('csv_export')
              downloadCsv(`transitional-${periodStart}.csv`, transitionalYearToCsvRows(res!))
            }}
          >
            CSVで保存
          </button>
        </div>
      )}
      <p className="hint">{TRANSITIONAL_CAP_ALLOCATION_NOTE}</p>
    </div>
  )
}
