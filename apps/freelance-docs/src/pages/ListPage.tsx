import { useMemo, useRef, useState } from 'react'
import { Notice } from '../components/Notice'
import { PageTitle } from '../components/PageTitle'
import { SalesChart } from '../components/SalesChart'
import { StatusSelect } from '../components/EditorBits'
import { navigate } from '../hooks/useHashRoute'
import { useShortcuts } from '../hooks/useShortcuts'
import { notify, useDocs } from '../hooks/useStore'
import { track } from '../lib/analytics'
import { todayIso } from '../lib/dates'
import { DOC_KINDS, KIND_META, STATUSES, statusLabel, type DocKind, type DocStatus } from '../lib/docKinds'
import { convertDoc, deleteDocs, duplicateDoc, setStatus } from '../lib/docs'
import { downloadCsv } from '../lib/download'
import { DEFAULT_JOURNAL, docsToCsvRows, dueState, journalRows, monthlySales, salesTotals } from '../lib/ledger'
import { daysBetween, formatDateJa, formatYen } from '../lib/text'

type Sort = 'updated' | 'date' | 'due' | 'amount'

export function ListPage({ tab }: { tab: 'list' | 'stats' }) {
  const docs = useDocs()
  const today = todayIso()
  const [kind, setKind] = useState<DocKind | ''>('')
  const [status, setStatusFilter] = useState<DocStatus | '' | 'unpaid' | 'overdue'>('')
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<Sort>('updated')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)
  const [account, setAccount] = useState(DEFAULT_JOURNAL.withholdingAccount)
  const search = useRef<HTMLInputElement>(null)
  useShortcuts({ '/': () => search.current?.focus() })

  const list = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean)
    const out = docs.filter((d) => {
      if (kind && d.kind !== kind) return false
      if (status === 'unpaid' && !(d.kind === 'invoice' && d.status === 'issued')) return false
      if (status === 'overdue' && dueState(d, today) !== 'overdue') return false
      if (status && status !== 'unpaid' && status !== 'overdue' && d.status !== status) return false
      const hay = `${d.counterpart} ${d.number} ${d.subject} ${d.memo} ${KIND_META[d.kind].label}`.toLowerCase()
      return words.every((w) => hay.includes(w))
    })
    const key: Record<Sort, (d: (typeof out)[number]) => string | number> = {
      updated: (d) => d.updatedAt,
      date: (d) => d.issueDate,
      due: (d) => d.dueDate || '9999',
      amount: (d) => d.total,
    }
    const dir = sort === 'due' ? 1 : -1
    return [...out].sort((a, b) => (key[sort](a) < key[sort](b) ? -dir : key[sort](a) > key[sort](b) ? dir : 0))
  }, [docs, kind, status, q, sort, today])

  const act = (ok: boolean, text: string) => {
    notify()
    setMsg(ok ? { kind: 'ok', text } : { kind: 'error', text: '保存できませんでした。' })
  }
  const toggle = (id: string) => {
    const s = new Set(selected)
    if (s.has(id)) s.delete(id)
    else s.add(id)
    setSelected(s)
  }
  const removeSelected = () => {
    if (!selected.size || !confirm(`選んだ${selected.size}件の書類を削除しますか？元に戻せません。`)) return
    act(deleteDocs([...selected]), `${selected.size}件を削除しました。`)
    setSelected(new Set())
  }
  const months = monthlySales(docs, today)
  const t = salesTotals(docs, today, `${today.slice(0, 4)}-01`)
  const sampleCount = docs.filter((d) => d.sample).length

  return (
    <div className="page">
      <PageTitle>発行した書類</PageTitle>
      <div className="seg-tabs" role="tablist" aria-label="表示">
        <a role="tab" href="#/list" aria-selected={tab === 'list'} className="seg-tab">
          一覧
        </a>
        <a role="tab" href="#/stats" aria-selected={tab === 'stats'} className="seg-tab">
          集計・CSV
        </a>
      </div>
      {msg && (
        <Notice kind={msg.kind} onClose={() => setMsg(null)}>
          {msg.text}
        </Notice>
      )}
      {sampleCount > 0 && (
        <Notice kind="info">
          サンプルの書類が{sampleCount}件あります。{' '}
          <button type="button" className="btn btn--secondary btn--small" onClick={() => act(deleteDocs(docs.filter((d) => d.sample).map((d) => d.id)), 'サンプルを削除しました。')}>
            サンプルを削除
          </button>
        </Notice>
      )}

      {tab === 'stats' ? (
        <>
          <dl className="stats stats--wide">
            <div>
              <dt>今年の請求額</dt>
              <dd>{formatYen(t.billed)}</dd>
            </div>
            <div>
              <dt>うち入金済み</dt>
              <dd>{formatYen(t.paid)}</dd>
            </div>
            <div>
              <dt>未入金（全期間）</dt>
              <dd>{formatYen(t.unpaid)}</dd>
            </div>
            <div>
              <dt>期日超過</dt>
              <dd className={t.overdue ? 'text-error' : ''}>{formatYen(t.overdue)}</dd>
            </div>
          </dl>
          <section className="card">
            <SalesChart data={months} />
            <p className="hint">発行済み（未入金）と入金済みの請求書を、請求日の月で集計しています（源泉徴収前の税込額）。下書き・取消は含めません。</p>
          </section>
          <section className="card" aria-labelledby="csv-h">
            <h2 id="csv-h">CSVで書き出す</h2>
            <p className="small">会計ソフトの取り込みに使える汎用の形式です（UTF-8・BOM付き）。列の対応づけは各ソフトの取り込み画面で行ってください。</p>
            <div className="field field--inline">
              <label htmlFor="wh-account">源泉徴収税額の勘定科目</label>
              <select id="wh-account" value={account} onChange={(e) => setAccount(e.target.value)}>
                <option value="事業主貸">事業主貸（個人事業主）</option>
                <option value="仮払税金">仮払税金（法人）</option>
                <option value="仮払金">仮払金</option>
              </select>
            </div>
            <div className="btn-row">
              <button
                type="button"
                className="btn btn--primary"
                disabled={!docs.length}
                onClick={() => {
                  track('csv_export')
                  downloadCsv(`journal-${today}.csv`, journalRows(docs, { ...DEFAULT_JOURNAL, withholdingAccount: account }))
                }}
              >
                仕訳CSV（売上・入金）
              </button>
              <button
                type="button"
                className="btn btn--secondary"
                disabled={!docs.length}
                onClick={() => {
                  track('csv_export')
                  downloadCsv(`documents-${today}.csv`, docsToCsvRows(docs))
                }}
              >
                書類の一覧CSV
              </button>
            </div>
            <p className="hint">仕訳: 請求日に「売掛金／売上高」（税率ごと）、入金済みの請求書は入金日に「普通預金・{account}／売掛金」を出します。</p>
          </section>
        </>
      ) : (
        <>
          <div className="filters" role="search">
            <div className="field">
              <label htmlFor="q">検索（相手・番号・件名）</label>
              <input id="q" ref={search} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="例: サンプル  （/ キーで移動）" />
            </div>
            <div className="field">
              <label htmlFor="f-kind">種類</label>
              <select id="f-kind" value={kind} onChange={(e) => setKind(e.target.value as DocKind | '')}>
                <option value="">すべて</option>
                {DOC_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {KIND_META[k].label}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="f-status">状態</label>
              <select id="f-status" value={status} onChange={(e) => setStatusFilter(e.target.value as typeof status)}>
                <option value="">すべて</option>
                <option value="unpaid">未入金の請求書</option>
                <option value="overdue">期日超過</option>
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {statusLabel('quote', s) === statusLabel('invoice', s) ? statusLabel('quote', s) : `${statusLabel('invoice', s)}・${statusLabel('quote', s)}`}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="f-sort">並べ替え</label>
              <select id="f-sort" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
                <option value="updated">更新が新しい順</option>
                <option value="date">日付が新しい順</option>
                <option value="due">期日が近い順</option>
                <option value="amount">金額が大きい順</option>
              </select>
            </div>
          </div>
          <div className="btn-row">
            <span className="small muted" role="status">
              {list.length}件{list.length !== docs.length && ` / 全${docs.length}件`}
            </span>
            {selected.size > 0 && (
              <button type="button" className="btn btn--ghost btn--small" onClick={removeSelected}>
                選んだ{selected.size}件を削除
              </button>
            )}
            <a href="#/home" className="btn btn--secondary btn--small">
              ＋ 新しく作る
            </a>
          </div>
          {list.length === 0 ? (
            <p className="card muted">{docs.length ? '条件に合う書類はありません。' : 'まだ書類がありません。ホームから作れます。'}</p>
          ) : (
            <ul className="doc-list" aria-label="書類の一覧">
              {list.map((d) => {
                const st = dueState(d, today)
                return (
                  <li key={d.id} className={`card doc-row${st === 'overdue' ? ' doc-row--overdue' : ''}`} data-testid="doc-row">
                    <input type="checkbox" className="doc-row__check" checked={selected.has(d.id)} onChange={() => toggle(d.id)} aria-label={`${KIND_META[d.kind].label} ${d.counterpart}を選ぶ`} />
                    <div className="doc-row__main">
                      <a href={`#/doc/${d.id}`} className="doc-row__title">
                        <span className="pill pill--kind">{KIND_META[d.kind].label}</span> {d.counterpart || '（相手未記入）'}
                        {d.subject && <span className="muted"> ／ {d.subject}</span>}
                      </a>
                      <p className="small muted">
                        {d.number && `${d.number} ・ `}
                        {formatDateJa(d.issueDate) || '日付なし'}
                        {d.dueDate && d.kind === 'invoice' && ` ・ 期日 ${formatDateJa(d.dueDate)}`}
                        {st === 'overdue' && <span className="text-error"> （{-daysBetween(today, d.dueDate)}日超過）</span>}
                        {st === 'soon' && <span className="text-warning"> （まもなく）</span>}
                        {d.paidAt && ` ・ 入金 ${formatDateJa(d.paidAt)}`}
                        {d.sample && ' ・ サンプル'}
                      </p>
                    </div>
                    <p className="doc-row__amount">{formatYen(d.total)}</p>
                    <div className="doc-row__actions">
                      <StatusSelect id={`st-${d.id}`} kind={d.kind} value={d.status} onChange={(s) => act(setStatus(d.id, s).ok, `${statusLabel(d.kind, s)}にしました。`)} />
                      {d.kind === 'quote' && (
                        <button
                          type="button"
                          className="btn btn--secondary btn--small"
                          onClick={() => {
                            const r = convertDoc(d.id, 'invoice')
                            if (r.ok) {
                              if (d.status === 'issued' || d.status === 'draft') setStatus(d.id, 'accepted')
                              notify()
                              navigate(`doc/${r.record.id}`)
                            }
                          }}
                        >
                          請求書にする
                        </button>
                      )}
                      {d.kind === 'invoice' && d.status === 'paid' && (
                        <button
                          type="button"
                          className="btn btn--secondary btn--small"
                          onClick={() => {
                            const r = convertDoc(d.id, 'receipt')
                            if (r.ok) {
                              notify()
                              navigate(`doc/${r.record.id}`)
                            }
                          }}
                        >
                          領収書を作る
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn--ghost btn--small"
                        onClick={() => {
                          const r = duplicateDoc(d.id)
                          if (r.ok) {
                            notify()
                            navigate(`doc/${r.record.id}`)
                          } else setMsg({ kind: 'error', text: r.error })
                        }}
                        aria-label={`${d.counterpart || '書類'}を複製`}
                      >
                        複製
                      </button>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </>
      )}
    </div>
  )
}
