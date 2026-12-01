import { useState } from 'react'
import { Notice } from '../components/Notice'
import { PageTitle } from '../components/PageTitle'
import { notify, useDocs, useSettings } from '../hooks/useStore'
import { COLORS, COLOR_LABEL } from '../lib/bizdoc'
import { HOLIDAY_SHIFT, todayIso } from '../lib/dates'
import { KIND_META } from '../lib/docKinds'
import { patternFor, suggestNumber } from '../lib/docs'
import { ROUNDING, TEMPLATES } from '../lib/invoice'
import { DEFAULT_PATTERNS, isValidPattern } from '../lib/numbering'
import { PAYMENT_TERMS } from '../lib/paymentTerms'
import type { Settings } from '../lib/store'
import { BackupCard } from './BookPage'

type Msg = { kind: 'ok' | 'error' | 'info'; text: string } | null
const NUM_KINDS = Object.keys(DEFAULT_PATTERNS) as (keyof typeof DEFAULT_PATTERNS)[]

export function SettingsPage({ onGuide }: { onGuide: () => void }) {
  const [s, update] = useSettings()
  const docs = useDocs()
  const [msg, setMsg] = useState<Msg>(null)
  const save = (patch: Partial<Settings>) => {
    if (!update(patch)) setMsg({ kind: 'error', text: '設定を保存できませんでした。' })
  }
  return (
    <div className="page page--narrow">
      <PageTitle>設定</PageTitle>
      {msg && (
        <Notice kind={msg.kind} onClose={() => setMsg(null)}>
          {msg.text}
        </Notice>
      )}
      <section className="card" aria-labelledby="look-h">
        <h2 id="look-h">表示</h2>
        <fieldset className="radio-row">
          <legend>テーマ</legend>
          {(['system', 'light', 'dark'] as const).map((t) => (
            <label key={t} className="check">
              <input type="radio" name="theme" checked={s.theme === t} onChange={() => save({ theme: t })} /> {{ system: '端末の設定に合わせる', light: 'ライト', dark: 'ダーク' }[t]}
            </label>
          ))}
        </fieldset>
        <button type="button" className="btn btn--secondary btn--small" onClick={onGuide}>
          はじめての方へ（ガイド）をもう一度見る
        </button>
      </section>

      <section className="card" aria-labelledby="def-h">
        <h2 id="def-h">新しい書類の既定値</h2>
        <div className="grid-2">
          <div className="field">
            <label htmlFor="s-template">テンプレート</label>
            <select id="s-template" value={s.template} onChange={(e) => save({ template: e.target.value as Settings['template'] })}>
              {Object.entries(TEMPLATES).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="s-color">色</label>
            <select id="s-color" value={s.color} onChange={(e) => save({ color: e.target.value as Settings['color'] })}>
              {Object.keys(COLORS).map((k) => (
                <option key={k} value={k}>
                  {COLOR_LABEL[k as keyof typeof COLORS]}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="s-rounding">消費税の端数処理</label>
            <select id="s-rounding" value={s.rounding} onChange={(e) => save({ rounding: e.target.value as Settings['rounding'] })}>
              {Object.entries(ROUNDING).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="s-terms">請求書の支払条件</label>
            <select id="s-terms" value={s.paymentTerms} onChange={(e) => save({ paymentTerms: e.target.value })}>
              <option value="">指定しない（期日を手で入力）</option>
              {PAYMENT_TERMS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="s-shift">期日が銀行休業日のとき</label>
            <select id="s-shift" value={s.holidayShift} onChange={(e) => save({ holidayShift: e.target.value as Settings['holidayShift'] })}>
              {Object.entries(HOLIDAY_SHIFT).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="s-valid">見積の有効期限（日数。0で空欄）</label>
            <input id="s-valid" type="number" min={0} max={365} value={s.quoteValidDays} onChange={(e) => save({ quoteValidDays: Math.max(0, Math.min(365, Math.floor(Number(e.target.value) || 0))) })} />
          </div>
        </div>
        <p className="hint">銀行休業日は土日・祝日（振替休日を含む）・12月31日〜1月3日です。</p>
      </section>

      <section className="card" aria-labelledby="num-h">
        <h2 id="num-h">通し番号（自動採番）</h2>
        <label className="check">
          <input type="checkbox" checked={s.autoNumber} onChange={(e) => save({ autoNumber: e.target.checked })} /> 新しい書類に番号を自動で入れる
        </label>
        <p className="hint">
          記号: <code>{'{YYYY}'}</code> 西暦・<code>{'{YY}'}</code> 下2桁・<code>{'{MM}'}</code> 月・<code>{'{DD}'}</code> 日・<code>{'{NNN}'}</code> 連番（Nの数が桁数）。年や月を入れると、その期間ごとに 1 から数え直します。
        </p>
        <div className="num-grid">
          {NUM_KINDS.map((k) => {
            const pat = patternFor(k, s)
            const ok = isValidPattern(pat)
            return (
              <div className="field" key={k}>
                <label htmlFor={`num-${k}`}>{KIND_META[k].label}</label>
                <input
                  id={`num-${k}`}
                  value={pat}
                  onChange={(e) => save({ numbering: { ...s.numbering, [k]: e.target.value } })}
                  aria-describedby={`num-${k}-next`}
                  autoComplete="off"
                />
                <p className={`small ${ok ? 'muted' : 'msg msg--warning'}`} id={`num-${k}-next`}>
                  {ok ? `次の番号: ${suggestNumber(k, todayIso(), docs, s)}` : '連番の記号（{NNN} など）を1つ入れてください'}
                </p>
              </div>
            )
          })}
        </div>
        <button type="button" className="btn btn--ghost btn--small" onClick={() => save({ numbering: {} })}>
          番号の形式を初期値に戻す
        </button>
      </section>

      <BackupCard
        onDone={(m) => {
          setMsg(m)
          notify()
        }}
      />
    </div>
  )
}
