import type { Issue } from '../lib/issues'

const LABEL = { error: '未記入・不足', warning: '要確認', info: '書き方の注意' } as const

/** 指摘の一覧。クリックで該当の入力欄へ移動する */
export function IssueList({ issues, okText }: { issues: Issue[]; okText: string }) {
  const errors = issues.filter((i) => i.severity === 'error').length
  const warnings = issues.filter((i) => i.severity === 'warning').length
  const jump = (field?: string) => {
    if (!field) return
    const el = document.getElementById(`f-${field}`) ?? document.getElementById(`f-${field.split('.')[0]}`)
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    el?.querySelector<HTMLElement>('input,select,textarea')?.focus({ preventScroll: true })
  }
  return (
    <section className="issues no-print" aria-live="polite">
      <h2 className="issues__title">
        チェック結果
        <span className={`badge badge--${errors ? 'error' : 'ok'}`}>必須漏れ {errors}件</span>
        <span className={`badge badge--${warnings ? 'warning' : 'ok'}`}>要確認 {warnings}件</span>
      </h2>
      {errors === 0 && warnings === 0 && <p className="msg msg--ok">{okText}</p>}
      <ul>
        {issues.map((i, k) => (
          <li key={k} className={`issue issue--${i.severity}`}>
            <span className="issue__tag">{LABEL[i.severity]}</span>
            {i.field ? (
              <button type="button" className="linklike" onClick={() => jump(i.field)}>
                {i.message}
              </button>
            ) : (
              <span>{i.message}</span>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
