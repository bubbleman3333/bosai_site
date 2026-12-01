import { PageTitle } from '../components/PageTitle'
import { useState } from 'react'
import { RELIEF_META } from '../config/rules'
import { SourceNote } from '../components/SourceNote'
import { judgeRelief, type ReliefInput } from '../lib/relief'
import { formatYen } from '../lib/text'

const EXCLUSIONS = [
  '課税期間を短縮している',
  '調整対象固定資産・高額特定資産・金地金等の仕入れ等により課税事業者になっている',
  '相続・合併・分割の特例により課税事業者になっている',
  '資本金1,000万円以上の新設法人・特定新規設立法人である',
  '恒久的施設を有しない国外事業者である',
]

const LABEL = { two: '2割特例を使える可能性があります', three: '3割特例を使える可能性があります', none: '特例は使えない可能性が高いです' } as const

/** 2割特例・3割特例が使えそうかを判定する（目安） */
export function ReliefPage() {
  const [entity, setEntity] = useState<ReliefInput['entity']>('individual')
  const [periodStart, setStart] = useState('2026-01-01')
  const [periodEnd, setEnd] = useState('2026-12-31')
  const [registered, setRegistered] = useState(true)
  const [baseSales, setBaseSales] = useState('')
  const [specified, setSpecified] = useState(false)
  const [excl, setExcl] = useState<boolean[]>(EXCLUSIONS.map(() => false))
  const [outputTax, setOutputTax] = useState('')

  const num = (s: string) => Number(s.replace(/,/g, ''))
  let res: ReturnType<typeof judgeRelief> | null = null
  let error = ''
  if (baseSales.trim() === '') error = '基準期間の課税売上高を入力してください（前々年・前々事業年度。0円でも可）。'
  else {
    try {
      res = judgeRelief({
        entity,
        periodStart,
        periodEnd,
        registered,
        baseSales: num(baseSales),
        specifiedPeriodOver: specified,
        excluded: excl.some(Boolean),
        outputTax: outputTax.trim() === '' ? undefined : num(outputTax),
      })
    } catch (e) {
      error = (e as Error).message
    }
  }

  return (
    <div className="page page--narrow">
      <PageTitle>2割特例・3割特例の判定</PageTitle>
      <p className="lead">インボイス登録で課税事業者になった小規模事業者向けの特例が使えそうかを、目安として判定します。</p>
      <div className="card">
        <fieldset>
          <legend>事業者</legend>
          <div className="radio-row">
            <label className="check">
              <input type="radio" name="entity" checked={entity === 'individual'} onChange={() => setEntity('individual')} /> 個人事業者
            </label>
            <label className="check">
              <input type="radio" name="entity" checked={entity === 'corporation'} onChange={() => setEntity('corporation')} /> 法人
            </label>
          </div>
          <label className="check">
            <input type="checkbox" checked={registered} onChange={(e) => setRegistered(e.target.checked)} /> インボイス（適格請求書発行事業者）の登録をしている
          </label>
        </fieldset>
        <fieldset>
          <legend>課税期間</legend>
          <div className="grid-2">
            <div className="field">
              <label htmlFor="rl-start">開始日</label>
              <input id="rl-start" type="date" value={periodStart} onChange={(e) => setStart(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="rl-end">終了日</label>
              <input id="rl-end" type="date" value={periodEnd} onChange={(e) => setEnd(e.target.value)} />
            </div>
          </div>
        </fieldset>
        <fieldset>
          <legend>売上</legend>
          <div className="field">
            <label htmlFor="rl-base">基準期間の課税売上高（円）</label>
            <input id="rl-base" inputMode="numeric" value={baseSales} onChange={(e) => setBaseSales(e.target.value)} placeholder="8000000" />
            <p className="hint">個人は前々年、法人は前々事業年度の課税売上高。</p>
          </div>
          <label className="check">
            <input type="checkbox" checked={specified} onChange={(e) => setSpecified(e.target.checked)} /> 特定期間の課税売上高（給与等の支払額）が1,000万円を超え、納税義務が免除されない
          </label>
          <div className="field">
            <label htmlFor="rl-tax">売上税額（任意・円）</label>
            <input id="rl-tax" inputMode="numeric" value={outputTax} onChange={(e) => setOutputTax(e.target.value)} />
            <p className="hint">入力すると納付税額の目安を計算します。</p>
          </div>
        </fieldset>
        <fieldset>
          <legend>除外事由（1つでも当てはまれば使えない可能性）</legend>
          {EXCLUSIONS.map((x, i) => (
            <label key={x} className="check check--top">
              <input type="checkbox" checked={excl[i]} onChange={(e) => setExcl(excl.map((v, k) => (k === i ? e.target.checked : v)))} /> {x}
            </label>
          ))}
        </fieldset>
      </div>
      {error && <p className="msg msg--error">{error}</p>}
      {res && (
        <section className={`result result--${res.result === 'none' ? 'warning' : 'ok'}`} aria-live="polite" data-testid="relief-result" data-result={res.result}>
          <p className="result__title">{LABEL[res.result]}（目安）</p>
          <ul className="plain">
            {res.reasons.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
          {res.payable !== undefined && (
            <p>
              納付税額の目安: <strong data-testid="relief-payable">{formatYen(res.payable)}</strong>（売上税額 × {res.result === 'two' ? '20' : '30'}%）
            </p>
          )}
          <ul className="plain small">
            {res.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </section>
      )}
      <section className="card">
        <h2>特例の概要</h2>
        <ul className="plain">
          <li>2割特例: 2023年10月1日〜2026年9月30日の日を含む課税期間。納付税額は売上税額の2割。</li>
          <li>3割特例: 個人事業者の令和9年分・令和10年分（2027年・2028年）。納付税額は売上税額の3割。法人は対象外。</li>
          <li>2028年4月以降は計算対象から除かれる取引があります（内容は未確認）。</li>
        </ul>
      </section>
      <SourceNote meta={RELIEF_META} />
    </div>
  )
}
