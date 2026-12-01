import { PageTitle } from '../components/PageTitle'
import { StatusPill } from '../components/EditorBits'
import { useDocs } from '../hooks/useStore'
import { todayIso } from '../lib/dates'
import { BIZ_KINDS, KIND_META } from '../lib/docKinds'
import { dueState, salesTotals, upcomingDue } from '../lib/ledger'
import { daysBetween, formatDateJa, formatYen } from '../lib/text'

const CREATE: { href: string; kind: keyof typeof KIND_META }[] = [
  ...BIZ_KINDS.map((k) => ({ href: `#/new/${k}`, kind: k })),
  { href: '#/new/contract', kind: 'contract' },
  { href: '#/terms', kind: 'terms' },
]

export function HomePage({ onGuide }: { onGuide: () => void }) {
  const docs = useDocs()
  const today = todayIso()
  const due = upcomingDue(docs, today)
  const recent = [...docs].sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1)).slice(0, 5)
  const t = salesTotals(docs, today, today.slice(0, 7))
  return (
    <div className="page">
      <PageTitle>書類をつくる</PageTitle>
      <ul className="create-grid" aria-label="作る書類を選ぶ">
        {CREATE.map((c) => (
          <li key={c.kind}>
            <a className={`create-card create-card--${c.kind}`} href={c.href}>
              <span className="create-card__label">{KIND_META[c.kind].label}</span>
              <span className="create-card__desc">{KIND_META[c.kind].summary}</span>
            </a>
          </li>
        ))}
      </ul>
      <p className="small muted">
        見積書から請求書・領収書へは、書類の画面の「この内容で作る」で1クリックで引き継げます。入力はこの端末の中だけに自動保存され、外部には送信しません。{' '}
        <button type="button" className="linklike" onClick={onGuide}>
          はじめての方へ（使い方とサンプル）
        </button>
      </p>

      <div className="dash">
        <section className="card" aria-labelledby="due-h">
          <h2 id="due-h">期日が近い・過ぎた請求書</h2>
          {due.length === 0 ? (
            <p className="muted small">7日以内に期日が来る未入金の請求書はありません。</p>
          ) : (
            <ul className="due-list">
              {due.map((d) => {
                const st = dueState(d, today)
                const diff = daysBetween(today, d.dueDate)
                return (
                  <li key={d.id} className={`due-item due-item--${st}`}>
                    <a href={`#/doc/${d.id}`}>
                      <span className="due-item__badge">{st === 'overdue' ? `${-diff}日超過` : diff === 0 ? '今日' : `あと${diff}日`}</span>
                      <span>{d.counterpart || '（宛先未記入）'}</span>
                      <span className="due-item__amount">{formatYen(d.total)}</span>
                      <span className="small muted">期日 {formatDateJa(d.dueDate)}</span>
                    </a>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
        <section className="card" aria-labelledby="sum-h">
          <h2 id="sum-h">今月のまとめ</h2>
          <dl className="stats">
            <div>
              <dt>今月の請求額</dt>
              <dd data-testid="stat-billed">{formatYen(t.billed)}</dd>
            </div>
            <div>
              <dt>未入金（全期間）</dt>
              <dd data-testid="stat-unpaid">{formatYen(t.unpaid)}</dd>
            </div>
            <div>
              <dt>期日超過</dt>
              <dd className={t.overdue ? 'text-error' : ''}>{formatYen(t.overdue)}</dd>
            </div>
          </dl>
          <a href="#/stats" className="small">
            月別の売上グラフを見る
          </a>
        </section>
      </div>

      <section className="card" aria-labelledby="recent-h">
        <h2 id="recent-h">最近の書類</h2>
        {recent.length === 0 ? (
          <p className="muted small">まだ書類がありません。上のボタンから作るか、「はじめての方へ」でサンプルを入れて試せます。</p>
        ) : (
          <ul className="recent-list">
            {recent.map((d) => (
              <li key={d.id}>
                <a href={`#/doc/${d.id}`}>
                  <span className="pill pill--kind">{KIND_META[d.kind].label}</span> {d.counterpart || '（相手未記入）'} <span className="muted small">{d.number}</span>
                </a>
                <StatusPill rec={d} />
                <span className="num small">{formatYen(d.total)}</span>
              </li>
            ))}
          </ul>
        )}
        <a href="#/list">すべての書類を見る</a>
      </section>
    </div>
  )
}
