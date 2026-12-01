import type { ReactNode } from 'react'
import { statusLabel, statusesFor, type DocKind, type DocStatus } from '../lib/docKinds'
import type { DocRecord } from '../lib/store'

export function StatusSelect({ kind, value, onChange, id = 'doc-status' }: { kind: DocKind; value: DocStatus; onChange: (s: DocStatus) => void; id?: string }) {
  return (
    <select id={id} className={`status-select status--${value}`} aria-label="状態" value={value} onChange={(e) => onChange(e.target.value as DocStatus)}>
      {statusesFor(kind).map((s) => (
        <option key={s} value={s}>
          {statusLabel(kind, s)}
        </option>
      ))}
    </select>
  )
}

export function StatusPill({ rec }: { rec: Pick<DocRecord, 'kind' | 'status'> }) {
  return <span className={`pill status--${rec.status}`}>{statusLabel(rec.kind, rec.status)}</span>
}

export function SavedIndicator({ savedAt, error, persisted }: { savedAt: Date | null; error: string; persisted: boolean }) {
  if (error) return <span className="msg msg--error small" role="alert">{error}</span>
  return (
    <span className="muted small" role="status" data-testid="saved">
      {savedAt ? `保存しました ${savedAt.toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}` : persisted ? 'この端末に保存済み' : '入力すると自動で保存します'}
    </span>
  )
}

export function Section({ title, children, id }: { title: string; children: ReactNode; id?: string }) {
  return (
    <fieldset id={id}>
      <legend>{title}</legend>
      {children}
    </fieldset>
  )
}

