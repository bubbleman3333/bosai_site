import type { RuleMeta } from '../config/rules'
import { formatDateJa } from '../lib/text'

/** 出典・最終確認日・未確認の表示 */
export function SourceNote({ meta, title = '根拠' }: { meta: RuleMeta; title?: string }) {
  return (
    <aside className="source-note no-print">
      <p className="source-note__head">
        <strong>{title}</strong>（最終確認日: {formatDateJa(meta.checkedOn)}）
        {!meta.verified && <span className="badge badge--warning">未確認</span>}
      </p>
      <ul>
        {meta.sources.map((s) => (
          <li key={s.url}>
            <a href={s.url} target="_blank" rel="noopener noreferrer">
              {s.label}
            </a>
            {s.unread && <span className="muted">（未読）</span>}
          </li>
        ))}
      </ul>
      {meta.note && <p className="muted small">{meta.note}</p>}
    </aside>
  )
}
