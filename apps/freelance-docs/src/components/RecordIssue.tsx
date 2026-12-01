import { useState } from 'react'
import { normalizeTerms, makeRecord, putDoc } from '../lib/docs'
import type { TermsInput } from '../lib/freelanceTerms'
import { SENT_VIA, type DocRecord } from '../lib/store'
import { todayIso } from '../lib/dates'
import { notify } from '../hooks/useStore'

/** 取引条件明示書の発行・送付を書類一覧に記録する（端末内のみ） */
export function RecordTerms({ terms }: { terms: TermsInput }) {
  const [open, setOpen] = useState(false)
  const [sentVia, setSentVia] = useState<NonNullable<DocRecord['sentVia']>>('email')
  const [sentAt, setSentAt] = useState(todayIso())
  const [memo, setMemo] = useState('')
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null)
  return (
    <div className="record no-print">
      <button type="button" className="btn btn--secondary" aria-expanded={open} onClick={() => { setOpen(!open); setResult(null) }}>
        発行を記録する
      </button>
      {result && (
        <p className={`msg msg--${result.ok ? 'ok' : 'error'}`} role="status">
          {result.text} {result.ok && <a href="#/list">書類一覧を見る</a>}
        </p>
      )}
      {open && (
        <form
          className="record__form"
          onSubmit={(e) => {
            e.preventDefault()
            const r = putDoc(makeRecord('terms', normalizeTerms(terms), { status: 'issued', sentVia, sentAt, memo }))
            notify()
            setResult(r.ok ? { ok: true, text: '書類一覧に記録しました。' } : { ok: false, text: r.error })
            if (r.ok) {
              setOpen(false)
              setMemo('')
            }
          }}
        >
          <div className="grid-2">
            <div className="field">
              <label htmlFor="rec-via-terms">送付方法</label>
              <select id="rec-via-terms" value={sentVia} onChange={(e) => setSentVia(e.target.value as typeof sentVia)}>
                {Object.entries(SENT_VIA).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="rec-at-terms">送付日</label>
              <input id="rec-at-terms" type="date" value={sentAt} onChange={(e) => setSentAt(e.target.value)} />
            </div>
          </div>
          <div className="field">
            <label htmlFor="rec-memo-terms">メモ（任意）</label>
            <input id="rec-memo-terms" value={memo} onChange={(e) => setMemo(e.target.value)} />
          </div>
          <p className="hint">記録はこの端末のブラウザの中だけにあります。送付の証拠にはなりません。明示した事実は、送ったメール等を保存してください。</p>
          <button type="submit" className="btn btn--primary">
            この内容で記録
          </button>
        </form>
      )}
    </div>
  )
}
