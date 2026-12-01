import type { CSSProperties } from 'react'
import { COLORS, RECEIPT_METHODS, billedAmount, filledItems, needsRevenueStamp, type BizDoc } from '../lib/bizdoc'
import { KIND_META } from '../lib/docKinds'
import { calcInvoiceTotals, lineAmount, rateLabel, toNum } from '../lib/invoice'
import { findTerm } from '../lib/paymentTerms'
import { checkRegistrationNumber } from '../lib/registrationNumber'
import { formatDateJa, formatYen } from '../lib/text'

const d = (s: string) => (s ? formatDateJa(s) : '')
const num = (s: string) => (s.trim() ? toNum(s).toLocaleString('ja-JP') : '')
const blank = (s: string) => <span className="sheet__blank">{s}</span>

/**
 * 印刷用の書面（見積書・発注書・納品書・請求書・領収書）。テンプレートは4種。
 * 請求書は適格請求書の記載事項6項目（発行者名・登録番号／取引年月日／内容と軽減の旨／税率ごとの合計と税率／税率ごとの税額／宛先）を必ず出す。
 */
export function DocSheet({ doc, logo, seal }: { doc: BizDoc; logo?: string; seal?: string }) {
  const meta = KIND_META[doc.kind]
  const totals = calcInvoiceTotals(doc)
  const items = filledItems(doc)
  const hasReduced = items.some((i) => i.rate === 'reduced')
  const reg = checkRegistrationNumber(doc.registrationNumber)
  const txDate = doc.transactionDateEnd ? `${d(doc.transactionDate)} 〜 ${d(doc.transactionDateEnd)}` : d(doc.transactionDate)
  const modeLabel = doc.priceMode === 'excluded' ? '税抜' : '税込'
  const withholding = doc.withholding === 'on' && (doc.kind === 'invoice' || doc.kind === 'quote')
  const billed = billedAmount(doc)
  const isReceipt = doc.kind === 'receipt'
  const honor = doc.buyerHonorific
  const style = { '--doc-accent': COLORS[doc.color] } as CSSProperties
  const amountLabel = withholding ? (doc.kind === 'quote' ? '源泉徴収後の御見積金額' : '差引ご請求額') : `${meta.amountLabel}（税込）`
  const term = findTerm(doc.paymentTerms)

  return (
    <article
      className={`print-sheet sheet sheet--doc sheet--${doc.template} sheet--kind-${doc.kind}`}
      style={style}
      aria-label={`${meta.label}のプレビュー`}
      data-template={doc.template}
      data-kind={doc.kind}
    >
      <header className="sheet__titlebar">
        {logo && <img src={logo} alt="" className="sheet__logo" />}
        <h2 className="sheet__title">{meta.title}</h2>
        <div className="sheet__meta">
          {doc.invoiceNumber && <p>No. {doc.invoiceNumber}</p>}
          <p>
            {meta.dateLabel}: {d(doc.issueDate) || '—'}
          </p>
        </div>
      </header>

      <div className="sheet__head">
        <div className="sheet__to-block">
          <p className="sheet__to">{doc.buyerName ? `${doc.buyerName}${honor ? ` ${honor}` : ''}` : isReceipt ? '　　　　　　　　　　様' : blank('（宛先未記入）')}</p>
          {doc.buyerAddress && !isReceipt && <p className="pre small-print">{doc.buyerAddress}</p>}
          {doc.subject && !isReceipt && <p className="sheet__subject">件名: {doc.subject}</p>}
          {!isReceipt && (
            <p className="sheet__lead">
              {doc.kind === 'quote' ? '下記のとおり御見積申し上げます。' : doc.kind === 'order' ? '下記のとおり発注いたします。' : doc.kind === 'delivery' ? '下記のとおり納品いたしました。' : '下記のとおりご請求申し上げます。'}
            </p>
          )}
          {!isReceipt && (
            <p className="sheet__total">
              <span>{amountLabel}</span> <strong data-testid="billed-amount">{formatYen(billed)}</strong>
            </p>
          )}
        </div>
        <div className="sheet__issuer">
          <div className="sheet__issuer-box">
            <p className="sheet__issuer-name">{doc.issuerName || blank('（発行者未記入）')}</p>
            {seal && <img src={seal} alt="" className="sheet__seal" />}
          </div>
          {doc.issuerAddress && <p className="pre">{doc.issuerAddress}</p>}
          {(doc.kind === 'invoice' || reg.normalized) && <p>登録番号: {reg.normalized || blank('（未記入）')}</p>}
        </div>
      </div>

      {isReceipt && (
        <div className="sheet__receipt">
          <p className="sheet__receipt-amount">
            <span>金額</span>
            <strong data-testid="billed-amount">{formatYen(billed)}</strong>
            <span>（税込）</span>
          </p>
          <p>但し {doc.receiptFor || blank('（但し書き未記入）')}</p>
          <p>上記正に領収いたしました。</p>
          <p className="small-print">
            お支払方法: {RECEIPT_METHODS[doc.receiptMethod]}
            {doc.transactionDate && ` ／ 受領日: ${d(doc.transactionDate)}`}
          </p>
          {doc.showStampBox && needsRevenueStamp(doc) && (
            <div className="sheet__stamp" aria-label="収入印紙の貼付欄">
              収入
              <br />
              印紙
            </div>
          )}
        </div>
      )}

      <dl className="sheet__facts">
        {(doc.kind === 'invoice' || doc.kind === 'delivery' || (isReceipt && reg.normalized)) && (
          <div>
            <dt>取引年月日</dt>
            <dd>{txDate || blank('（未記入）')}</dd>
          </div>
        )}
        {doc.kind === 'quote' && doc.validUntil && (
          <div>
            <dt>有効期限</dt>
            <dd>{d(doc.validUntil)}</dd>
          </div>
        )}
        {doc.kind === 'order' && (
          <div>
            <dt>納期</dt>
            <dd>{d(doc.deliveryDate) || '—'}</dd>
          </div>
        )}
        {(doc.kind === 'order' || doc.kind === 'quote') && doc.deliveryPlace && (
          <div>
            <dt>納品場所</dt>
            <dd>{doc.deliveryPlace}</dd>
          </div>
        )}
        {doc.kind === 'invoice' && doc.paymentDueDate && (
          <div>
            <dt>お支払期限</dt>
            <dd data-testid="due-date">{d(doc.paymentDueDate)}</dd>
          </div>
        )}
        {(doc.kind === 'quote' || doc.kind === 'order') && term && (
          <div>
            <dt>お支払条件</dt>
            <dd>{term.label}</dd>
          </div>
        )}
      </dl>

      <table className="sheet__items">
        <thead>
          <tr>
            <th scope="col">内容</th>
            <th scope="col" className="num">
              数量
            </th>
            <th scope="col" className="num">
              単価（{modeLabel}）
            </th>
            <th scope="col" className="num">
              金額（{modeLabel}）
            </th>
            <th scope="col" className="num">
              税率
            </th>
          </tr>
        </thead>
        <tbody>
          {items.map((it, i) => (
            <tr key={i}>
              <td>
                {it.description}
                {it.rate === 'reduced' && ' ※'}
              </td>
              <td className="num">
                {it.quantity}
                {it.unit && <span className="unit">{it.unit}</span>}
              </td>
              <td className="num">{num(it.unitPrice)}</td>
              <td className="num">{lineAmount(it).toLocaleString('ja-JP')}</td>
              <td className="num">{rateLabel(it.rate)}</td>
            </tr>
          ))}
          {items.length === 0 && (
            <tr>
              <td colSpan={5} className="sheet__blank">
                （明細なし）
              </td>
            </tr>
          )}
        </tbody>
      </table>

      <table className="sheet__summary">
        <thead>
          <tr>
            <th scope="col">税率</th>
            <th scope="col" className="num">
              対象金額（税抜）
            </th>
            <th scope="col" className="num">
              消費税額等
            </th>
            <th scope="col" className="num">
              合計（税込）
            </th>
          </tr>
        </thead>
        <tbody>
          {totals.byRate.map((r) => (
            <tr key={r.rate}>
              <td>
                {r.percent}%対象{r.rate === 'reduced' ? '（軽減税率）' : ''}
              </td>
              <td className="num">{formatYen(r.totalExcluded)}</td>
              <td className="num">{formatYen(r.tax)}</td>
              <td className="num">{formatYen(r.totalIncluded)}</td>
            </tr>
          ))}
          {totals.exemptTotal !== 0 && (
            <tr>
              <td>対象外（立替金など）</td>
              <td className="num">{formatYen(totals.exemptTotal)}</td>
              <td className="num">—</td>
              <td className="num">{formatYen(totals.exemptTotal)}</td>
            </tr>
          )}
          <tr className="sheet__grand">
            <td>合計</td>
            <td className="num">{formatYen(totals.subtotalExcluded)}</td>
            <td className="num">{formatYen(totals.totalTax)}</td>
            <td className="num">{formatYen(totals.grandTotal)}</td>
          </tr>
          {withholding && (
            <>
              <tr>
                <td colSpan={3}>
                  源泉徴収税額（{doc.withholdingBase === 'included' ? '税込' : '税抜'} {formatYen(totals.withholdingBaseAmount)} に対して）
                </td>
                <td className="num" data-testid="withholding-tax">
                  −{formatYen(totals.withholdingTax)}
                </td>
              </tr>
              <tr className="sheet__grand">
                <td colSpan={3}>{doc.kind === 'quote' ? '源泉徴収後の金額' : '差引ご請求額'}</td>
                <td className="num" data-testid="net-payable">
                  {formatYen(totals.netPayable)}
                </td>
              </tr>
            </>
          )}
        </tbody>
      </table>
      {hasReduced && <p className="small-print">※は軽減税率対象</p>}
      {doc.bankInfo && (doc.kind === 'invoice' || doc.kind === 'quote') && <p className="pre sheet__bank">お振込先: {doc.bankInfo}</p>}
      {doc.notes && (
        <div className="sheet__notes">
          <p className="sheet__notes-title">備考</p>
          <p className="pre">{doc.notes}</p>
        </div>
      )}
      <p className="sheet__footnote">本書は作成支援ツールで作成。内容の適法性を保証するものではありません。</p>
    </article>
  )
}
