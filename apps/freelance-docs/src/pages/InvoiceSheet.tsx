import { TAX_RATES } from '../config/rules'
import { calcInvoiceTotals, lineAmount, type InvoiceInput } from '../lib/invoice'
import { checkRegistrationNumber } from '../lib/registrationNumber'
import { formatDateJa, formatYen } from '../lib/text'

/**
 * 印刷用の適格請求書。テンプレートは「標準」と「シンプル」の2種。
 * どちらも記載事項6項目（発行者名・登録番号／取引年月日／内容と軽減の旨／税率ごとの合計と税率／税率ごとの税額／宛先）を必ず出す。
 */
export function InvoiceSheet({ inv, logo, seal }: { inv: InvoiceInput; logo?: string; seal?: string }) {
  const totals = calcInvoiceTotals(inv)
  const items = inv.items.filter((i) => i.description || i.unitPrice)
  const hasReduced = items.some((i) => i.rate === 'reduced')
  const reg = checkRegistrationNumber(inv.registrationNumber)
  const d = (s: string) => (s ? formatDateJa(s) : '')
  const txDate = inv.transactionDateEnd ? `${d(inv.transactionDate)} 〜 ${d(inv.transactionDateEnd)}` : d(inv.transactionDate)
  const modeLabel = inv.priceMode === 'excluded' ? '税抜' : '税込'
  const simple = inv.template === 'simple'
  const withholding = inv.withholding === 'on'
  const billed = withholding ? totals.netPayable : totals.grandTotal
  const blank = (s: string) => <span className="sheet__blank">{s}</span>

  return (
    <article className={`print-sheet sheet sheet--invoice ${simple ? 'sheet--simple' : 'sheet--standard'}`} aria-label="適格請求書のプレビュー" data-template={inv.template}>
      <div className="sheet__titlebar">
        {logo && <img src={logo} alt="" className="sheet__logo" />}
        <h2 className="sheet__title">請求書</h2>
      </div>
      {simple && (
        <p className="sheet__hero">
          <span>{withholding ? '差引ご請求額' : 'ご請求金額（税込）'}</span>
          <strong data-testid="billed-amount">{formatYen(billed)}</strong>
        </p>
      )}
      <div className="sheet__head">
        <div>
          <p className="sheet__to">{inv.buyerName ? `${inv.buyerName} 御中` : blank('（宛先未記入）')}</p>
          {!simple && (
            <p className="sheet__total">
              {withholding ? '差引ご請求額' : 'ご請求金額'} <strong data-testid="billed-amount">{formatYen(billed)}</strong>
              {!withholding && '（税込）'}
            </p>
          )}
          {inv.paymentDueDate && <p>お支払期限: {d(inv.paymentDueDate)}</p>}
        </div>
        <div className="sheet__issuer">
          {inv.invoiceNumber && <p>請求書番号: {inv.invoiceNumber}</p>}
          <p>請求日: {d(inv.issueDate) || '—'}</p>
          <div className="sheet__issuer-box">
            <p className="sheet__issuer-name">{inv.issuerName || blank('（発行者未記入）')}</p>
            {seal && <img src={seal} alt="" className="sheet__seal" />}
          </div>
          {inv.issuerAddress && <p className="pre">{inv.issuerAddress}</p>}
          <p>登録番号: {reg.normalized || blank('（未記入）')}</p>
        </div>
      </div>
      <p>取引年月日: {txDate || blank('（未記入）')}</p>
      <table className="sheet__items">
        <thead>
          <tr>
            <th>内容</th>
            <th className="num">数量</th>
            <th className="num">単価（{modeLabel}）</th>
            <th className="num">金額（{modeLabel}）</th>
            <th className="num">税率</th>
          </tr>
        </thead>
        <tbody>
          {items.map((it, i) => (
            <tr key={i}>
              <td>
                {it.description}
                {it.rate === 'reduced' && ' ※'}
              </td>
              <td className="num">{it.quantity}</td>
              <td className="num">{it.unitPrice ? Number(it.unitPrice.replace(/,/g, '')).toLocaleString('ja-JP') : ''}</td>
              <td className="num">{lineAmount(it).toLocaleString('ja-JP')}</td>
              <td className="num">{TAX_RATES[it.rate].percent}%</td>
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
            <th>税率</th>
            <th className="num">対象金額（税抜）</th>
            <th className="num">消費税額等</th>
            <th className="num">合計（税込）</th>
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
          <tr className="sheet__grand">
            <td>合計</td>
            <td className="num">{formatYen(totals.totalExcluded)}</td>
            <td className="num">{formatYen(totals.totalTax)}</td>
            <td className="num">{formatYen(totals.grandTotal)}</td>
          </tr>
          {withholding && (
            <>
              <tr>
                <td colSpan={3}>源泉徴収税額（税抜合計 {formatYen(totals.totalExcluded)} に対して）</td>
                <td className="num" data-testid="withholding-tax">
                  −{formatYen(totals.withholdingTax)}
                </td>
              </tr>
              <tr className="sheet__grand">
                <td colSpan={3}>差引ご請求額</td>
                <td className="num" data-testid="net-payable">
                  {formatYen(totals.netPayable)}
                </td>
              </tr>
            </>
          )}
        </tbody>
      </table>
      {hasReduced && <p>※は軽減税率対象</p>}
      {inv.bankInfo && <p className="pre">お振込先: {inv.bankInfo}</p>}
      {inv.notes && <p className="pre">{inv.notes}</p>}
      <p className="sheet__footnote">本書は作成支援ツールで作成。内容の適法性を保証するものではありません。</p>
    </article>
  )
}
