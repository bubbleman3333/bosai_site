import { useState } from 'react'
import type { MonthSales } from '../lib/ledger'
import { formatYen } from '../lib/text'

const W = 640
const H = 220
const PAD = { l: 56, r: 8, t: 12, b: 28 }

const niceMax = (v: number) => {
  if (v <= 0) return 100_000
  const p = 10 ** Math.floor(Math.log10(v))
  const n = v / p
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p
}
const shortYen = (v: number) => (v >= 10_000 ? `${(v / 10_000).toLocaleString('ja-JP')}万` : v.toLocaleString('ja-JP'))

/** 月別の売上（入金済み・未入金の積み上げ棒）。凡例と表も出す */
export function SalesChart({ data }: { data: MonthSales[] }) {
  const [hover, setHover] = useState<number | null>(null)
  const [table, setTable] = useState(false)
  const max = niceMax(Math.max(...data.map((d) => d.paid + d.unpaid)))
  const iw = W - PAD.l - PAD.r
  const ih = H - PAD.t - PAD.b
  const bw = iw / data.length
  const barW = Math.min(28, bw * 0.6)
  const y = (v: number) => PAD.t + ih - (v / max) * ih
  const ticks = [0, max / 2, max]
  const h = hover !== null ? data[hover] : null
  return (
    <figure className="chart">
      <div className="chart__head">
        <figcaption className="chart__title">月別の売上（請求日の月・税込）</figcaption>
        <ul className="chart__legend" aria-label="凡例">
          <li>
            <span className="chart__key chart__key--paid" aria-hidden="true" /> 入金済み
          </li>
          <li>
            <span className="chart__key chart__key--unpaid" aria-hidden="true" /> 未入金
          </li>
        </ul>
        <button type="button" className="btn btn--ghost btn--small" onClick={() => setTable(!table)} aria-pressed={table}>
          {table ? 'グラフで見る' : '表で見る'}
        </button>
      </div>
      {table ? (
        <table className="data-table" data-testid="sales-table">
          <thead>
            <tr>
              <th scope="col">月</th>
              <th scope="col" className="num">
                入金済み
              </th>
              <th scope="col" className="num">
                未入金
              </th>
              <th scope="col" className="num">
                件数
              </th>
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.month}>
                <th scope="row">{d.month.replace('-', '年')}月</th>
                <td className="num">{formatYen(d.paid)}</td>
                <td className="num">{formatYen(d.unpaid)}</td>
                <td className="num">{d.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="chart__plot">
          <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`月別の売上。${data.map((d) => `${Number(d.month.slice(5))}月 ${formatYen(d.paid + d.unpaid)}`).join('、')}`} onMouseLeave={() => setHover(null)}>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} className="chart__grid" />
                <text x={PAD.l - 6} y={y(t) + 4} textAnchor="end" className="chart__axis">
                  {shortYen(t)}
                </text>
              </g>
            ))}
            {data.map((d, i) => {
              const cx = PAD.l + bw * i + bw / 2
              const x = cx - barW / 2
              const paidTop = y(d.paid)
              const totalTop = y(d.paid + d.unpaid)
              const gap = d.paid > 0 && d.unpaid > 0 ? 2 : 0
              return (
                <g key={d.month} onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} tabIndex={0} aria-label={`${d.month} 入金済み${formatYen(d.paid)} 未入金${formatYen(d.unpaid)}`}>
                  <rect x={PAD.l + bw * i} y={PAD.t} width={bw} height={ih} className="chart__hit" />
                  {d.paid > 0 && <rect x={x} y={paidTop} width={barW} height={y(0) - paidTop} rx={2} className="chart__bar chart__bar--paid" />}
                  {d.unpaid > 0 && <rect x={x} y={totalTop} width={barW} height={Math.max(0, paidTop - totalTop - gap)} rx={2} className="chart__bar chart__bar--unpaid" />}
                  <text x={cx} y={H - 8} textAnchor="middle" className="chart__axis">
                    {Number(d.month.slice(5))}月
                  </text>
                </g>
              )
            })}
            <line x1={PAD.l} x2={W - PAD.r} y1={y(0)} y2={y(0)} className="chart__base" />
          </svg>
          {h && hover !== null && (
            <div className="chart__tip" style={{ left: `${((PAD.l + bw * hover + bw / 2) / W) * 100}%` }} role="status">
              <strong>{h.month.replace('-', '年')}月</strong>
              <br />
              入金済み {formatYen(h.paid)}
              <br />
              未入金 {formatYen(h.unpaid)}（{h.count}件）
            </div>
          )}
        </div>
      )}
    </figure>
  )
}
