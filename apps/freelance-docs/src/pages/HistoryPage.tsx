import { useState } from 'react'
import { Notice } from '../components/Notice'
import { navigate } from '../hooks/useHashRoute'
import { track } from '../lib/analytics'
import { downloadCsv } from '../lib/download'
import { emptyTerms } from '../lib/freelanceTerms'
import { emptyInvoice } from '../lib/invoice'
import { HISTORY_LIMIT, SENT_VIA, loadHistory, saveHistory, snapshotAsInvoice, snapshotAsTerms, type HistoryEntry } from '../lib/store'
import { hasDraft, saveDraft } from '../lib/storage'
import { formatDateJa, formatYen } from '../lib/text'
import { HISTORY_KIND, historyToCsvRows } from '../lib/history'

const KIND = HISTORY_KIND

export function HistoryPage() {
  const [list, setList] = useState<HistoryEntry[]>(loadHistory)
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)

  const duplicate = (e: HistoryEntry) => {
    if (hasDraft(e.kind) && !confirm(`${KIND[e.kind]}の下書きがあります。この記録の内容で上書きしますか？`)) return
    const data = e.kind === 'terms' ? { ...emptyTerms(), ...snapshotAsTerms(e) } : { ...emptyInvoice(), ...snapshotAsInvoice(e) }
    if (!saveDraft(e.kind, data)) {
      setMsg({ kind: 'error', text: '保存できませんでした。' })
      return
    }
    navigate(e.kind)
  }
  const remove = (e: HistoryEntry) => {
    if (!confirm(`${e.counterpart || '（相手未記入）'}の記録を削除しますか？`)) return
    const next = list.filter((x) => x.id !== e.id)
    if (saveHistory(next)) {
      setList(next)
      setMsg({ kind: 'ok', text: '記録を削除しました。' })
    }
  }

  return (
    <div className="page page--narrow">
      <h1>発行・送付の履歴</h1>
      <p className="lead">明示書・請求書の画面で「発行を記録する」を押すと、ここに残ります（最大{HISTORY_LIMIT}件。超えると古いものから消えます）。</p>
      <Notice kind="info">
        記録はこの端末のブラウザの中だけにあります。送付の証拠にはなりません。明示した事実は、送ったメール等を保存してください。
      </Notice>
      {msg && (
        <Notice kind={msg.kind} onClose={() => setMsg(null)}>
          {msg.text}
        </Notice>
      )}
      <div className="btn-row">
        <button
          type="button"
          className="btn btn--secondary"
          disabled={list.length === 0}
          onClick={() => {
            track('csv_export')
            downloadCsv('history.csv', historyToCsvRows(list))
          }}
        >
          履歴をCSVで保存
        </button>
        <span className="muted small">{list.length} / {HISTORY_LIMIT}件</span>
      </div>
      {list.length === 0 ? (
        <p className="card muted">まだ記録がありません。</p>
      ) : (
        <ul className="history-list" aria-label="履歴の一覧">
          {list.map((e) => (
            <li key={e.id} className="card history-item">
              <div>
                <p className="history-item__title">
                  <span className="pill">{KIND[e.kind]}</span> {e.counterpart || '（相手未記入）'}
                </p>
                <p className="small muted">
                  書類の日付 {formatDateJa(e.docDate) || '—'}
                  {e.total !== undefined && ` ・ ${formatYen(e.total)}`} ・ {SENT_VIA[e.sentVia]}で{formatDateJa(e.sentAt) || '—'}に送付
                </p>
                {e.memo && <p className="small">{e.memo}</p>}
              </div>
              <div className="btn-row">
                <button type="button" className="btn btn--secondary btn--small" onClick={() => duplicate(e)}>
                  下書きに複製
                </button>
                <button type="button" className="btn btn--ghost btn--small" onClick={() => remove(e)} aria-label={`${e.counterpart}の記録を削除`}>
                  削除
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
