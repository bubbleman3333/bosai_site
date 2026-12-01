import { useState } from 'react'
import { PageTitle } from '../components/PageTitle'
import { SourceNote } from '../components/SourceNote'
import { WITHHOLDING_META } from '../config/rules'
import { normalizeNumberInput } from '../lib/bizdoc'
import { toNum } from '../lib/invoice'
import { formatYen } from '../lib/text'
import { calcWithholding, grossFromNet } from '../lib/withholding'
import { WithholdingDetail } from './BizEditor'

/** 源泉徴収税額の計算（額面から・手取りから） */
export function GensenPage() {
  const [mode, setMode] = useState<'gross' | 'net'>('gross')
  const [amount, setAmount] = useState('100000')
  const [tax, setTax] = useState<'separate' | 'included' | 'none'>('separate')
  const v = Math.max(0, Math.floor(toNum(amount)))
  // 消費税を区分して記載する場合は税抜の報酬額が対象
  const result = (() => {
    if (mode === 'gross') {
      const base = v
      const consumption = tax === 'separate' ? Math.floor(base * 0.1) : 0
      const w = calcWithholding(base)
      return { base, consumption, w, net: base + consumption - w }
    }
    const r = grossFromNet(v, tax === 'separate' ? 10 : 0)
    const consumption = tax === 'separate' ? Math.floor(r.gross * 0.1) : 0
    return { base: r.gross, consumption, w: r.tax, net: r.gross + consumption - r.tax }
  })()
  return (
    <div className="page page--narrow">
      <PageTitle>源泉徴収税額の計算</PageTitle>
      <p className="lead">報酬・料金（デザイン料・原稿料・講演料など）の源泉徴収税額を計算します。100万円以下の部分は10.21%、100万円を超える部分は20.42%です。手取りから額面の逆算もできます。</p>
      <section className="card">
        <div className="seg-tabs" role="radiogroup" aria-label="計算の向き">
          <label className={`seg-tab${mode === 'gross' ? ' is-on' : ''}`}>
            <input type="radio" name="gmode" checked={mode === 'gross'} onChange={() => setMode('gross')} className="visually-hidden" />
            報酬額から計算
          </label>
          <label className={`seg-tab${mode === 'net' ? ' is-on' : ''}`}>
            <input type="radio" name="gmode" checked={mode === 'net'} onChange={() => setMode('net')} className="visually-hidden" />
            手取りから逆算
          </label>
        </div>
        <div className="grid-2">
          <div className="field">
            <label htmlFor="g-amount">{mode === 'gross' ? '報酬額（税抜・円）' : '受け取りたい額（円）'}</label>
            <input id="g-amount" inputMode="numeric" value={amount} onChange={(e) => setAmount(normalizeNumberInput(e.target.value))} />
          </div>
          <div className="field">
            <label htmlFor="g-tax">消費税</label>
            <select id="g-tax" value={tax} onChange={(e) => setTax(e.target.value as typeof tax)}>
              <option value="separate">請求書で区分して記載（10%）</option>
              <option value="none">消費税なし・免税</option>
            </select>
          </div>
        </div>
        <dl className="stats stats--wide" aria-live="polite">
          <div>
            <dt>報酬額（税抜）</dt>
            <dd data-testid="g-base">{formatYen(result.base)}</dd>
          </div>
          <div>
            <dt>消費税</dt>
            <dd>{formatYen(result.consumption)}</dd>
          </div>
          <div>
            <dt>源泉徴収税額</dt>
            <dd data-testid="g-tax-amount">−{formatYen(result.w)}</dd>
          </div>
          <div>
            <dt>差引の受取額</dt>
            <dd data-testid="g-net">
              <strong>{formatYen(result.net)}</strong>
            </dd>
          </div>
        </dl>
        <WithholdingDetail base={result.base} />
        <p className="hint">
          消費税額を請求書で区分して記載している場合、源泉徴収の対象は税抜の報酬額にできます。逆算は1円単位の切り捨てのため、受取額が目標を数円上回ることがあります。報酬が源泉徴収の対象かどうかは判定しません。
        </p>
        <a className="btn btn--primary" href="#/new/invoice">
          源泉徴収つきの請求書を作る
        </a>
      </section>
      <SourceNote meta={WITHHOLDING_META} title="源泉徴収の根拠" />
    </div>
  )
}
