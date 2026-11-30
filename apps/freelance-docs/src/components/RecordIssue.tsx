import { useState } from 'react'
import { HISTORY_LIMIT, SENT_VIA, addHistory, loadHistory, type HistoryEntry } from '../lib/store'

const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** 発行・送付を端末内の履歴に記録する */
export function RecordIssue(props: {
  kind: HistoryEntry['kind']
  counterpart: string
  docDate: string
  total?: number
  snapshot: Record<string, unknown>
}) {
  const [open, setOpen] = useState(false)
  const [sentVia, setSentVia] = useState<HistoryEntry['sentVia']>('email')
  const [sentAt, setSentAt] = useState(today())
  const [memo, setMemo] = useState('')
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null)
  const full = open && loadHistory().length >= HISTORY_LIMIT

  return (
    <div className="record no-print">
      <button type="button" className="btn btn--secondary" aria-expanded={open} onClick={() => { setOpen(!open); setResult(null) }}>
        発行を記録する
      </button>
      {result && (
        <p className={`msg msg--${result.ok ? 'ok' : 'error'}`} role="status">
          {result.text} {result.ok && <a href="#/history">履歴を見る</a>}
        </p>
      )}
      {open && (
        <form
          className="record__form"
          onSubmit={(e) => {
            e.preventDefault()
            const ok = addHistory({ kind: props.kind, counterpart: props.counterpart, docDate: props.docDate, total: props.total, sentVia, sentAt, memo, snapshot: props.snapshot })
            setResult(ok ? { ok, text: '履歴に記録しました。' } : { ok, text: '保存できませんでした。画像を小さくするか、履歴を減らしてください。' })
            if (ok) {
              setOpen(false)
              setMemo('')
            }
          }}
        >
          <div className="grid-2">
            <div className="field">
              <label htmlFor={`rec-via-${props.kind}`}>送付方法</label>
              <select id={`rec-via-${props.kind}`} value={sentVia} onChange={(e) => setSentVia(e.target.value as HistoryEntry['sentVia'])}>
                {Object.entries(SENT_VIA).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor={`rec-at-${props.kind}`}>送付日</label>
              <input id={`rec-at-${props.kind}`} type="date" value={sentAt} onChange={(e) => setSentAt(e.target.value)} />
            </div>
          </div>
          <div className="field">
            <label htmlFor={`rec-memo-${props.kind}`}>メモ（任意）</label>
            <input id={`rec-memo-${props.kind}`} value={memo} onChange={(e) => setMemo(e.target.value)} />
          </div>
          {full && <p className="msg msg--warning">履歴が{HISTORY_LIMIT}件あります。記録すると最も古いものが消えます。</p>}
          <p className="hint">記録はこの端末のブラウザの中だけにあります。送付の証拠にはなりません。明示した事実は、送ったメール等を保存してください。</p>
          <button type="submit" className="btn btn--primary">
            この内容で記録
          </button>
        </form>
      )}
    </div>
  )
}
