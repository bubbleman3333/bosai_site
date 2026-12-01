import {
  NON_CASH_REQUIREMENTS,
  PAYMENT_METHODS,
  UNFIXABLE_FIELDS,
  type TermsInput,
  type UnfixableKey,
} from '../lib/freelanceTerms'
import { formatDateJa } from '../lib/text'

const BLANK = <span className="sheet__blank">（未記入）</span>

/** 印刷用の取引条件明示書 */
export function TermsSheet({ t }: { t: TermsInput }) {
  const unfixed = new Set(t.unfixed)
  const u = (key: UnfixableKey, value: React.ReactNode, filled: boolean) => {
    if (unfixed.has(key)) {
      return (
        <span>
          未定（理由: {t.unfixedReason || '—'}、決定予定日: {formatDateJa(t.unfixedPlannedDate) || '—'}）
        </span>
      )
    }
    return filled ? value : BLANK
  }
  const date = (s: string) => (s ? formatDateJa(s) : '')
  const amount = t.rewardAmount ? `${Number(t.rewardAmount.replace(/,/g, '')).toLocaleString('ja-JP')}円` : ''
  const taxNote = t.rewardTaxIncluded === 'included' ? '（消費税等を含む・内税）' : '（税抜。別途消費税等）'
  const period = t.deliveryDateEnd ? `${date(t.deliveryDate)} 〜 ${date(t.deliveryDateEnd)}` : date(t.deliveryDate)

  const rows: [string, React.ReactNode][] = [
    ['委託事業者（発注者）', t.clientName || BLANK],
    ['特定受託事業者（受託者）', t.freelancerName || BLANK],
    ['業務委託をした日', date(t.commissionDate) || BLANK],
    ['給付の内容', u('content', <span key="c" className="pre">{t.content}</span>, !!t.content)],
    ['給付を受領する期日（期間）', u('deliveryDate', period, !!t.deliveryDate)],
    ['給付を受領する場所', u('deliveryPlace', t.deliveryPlace, !!t.deliveryPlace)],
  ]
  if (t.hasInspection) rows.push(['検査を完了する期日', u('inspectionDate', date(t.inspectionDate), !!t.inspectionDate)])
  rows.push([
    '報酬の額',
    u(
      'reward',
      <span key="r">
        {amount && (
          <>
            {amount}
            {taxNote}
          </>
        )}
        {amount && t.rewardFormula && <br />}
        {t.rewardFormula && <>算定方法: {t.rewardFormula}</>}
      </span>,
      !!(t.rewardAmount || t.rewardFormula),
    ),
  ])
  if (t.expenses) rows.push(['費用の負担', <span key="e" className="pre">{t.expenses}</span>])
  rows.push(['支払期日', u('paymentDueDate', date(t.paymentDueDate), !!t.paymentDueDate)])
  rows.push([
    '支払方法',
    <span key="m">
      {PAYMENT_METHODS[t.paymentMethod]}
      {NON_CASH_REQUIREMENTS[t.paymentMethod] && (
        <>
          <br />
          {t.paymentMethodDetail || BLANK}
        </>
      )}
    </span>,
  ])
  if (t.isResubcontract) {
    rows.push([
      '再委託に関する事項',
      <span key="s">
        本業務は再委託です。元委託者: {t.originalClientName || BLANK}
        <br />
        元委託業務の対価の支払期日: {date(t.originalPaymentDueDate) || BLANK}
      </span>,
    ])
  }
  if (t.unfixed.length > 0) {
    rows.push([
      '未定事項',
      <span key="u">
        {t.unfixed.map((k) => UNFIXABLE_FIELDS[k]).join('、')}
        <br />
        定められない理由: {t.unfixedReason || BLANK}
        <br />
        定める予定期日: {date(t.unfixedPlannedDate) || BLANK}
      </span>,
    ])
  }
  if (t.notes) rows.push(['その他', <span key="n" className="pre">{t.notes}</span>])

  return (
    <article className="print-sheet sheet" aria-label="取引条件明示書のプレビュー">
      <h2 className="sheet__title">取引条件明示書</h2>
      <p className="sheet__lead">
        特定受託事業者に係る取引の適正化等に関する法律 第3条に基づき、次のとおり取引条件を明示します。
      </p>
      <p className="sheet__to">{t.freelancerName ? `${t.freelancerName} 様` : ''}</p>
      <table className="sheet__table">
        <tbody>
          {rows.map(([k, v]) => (
            <tr key={k}>
              <th>{k}</th>
              <td>{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="sheet__from">{t.clientName}</p>
      <p className="sheet__footnote">本書は作成支援ツールで作成。内容の適法性を保証するものではありません。</p>
    </article>
  )
}
