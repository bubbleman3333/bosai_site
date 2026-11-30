import { useFieldArray } from 'react-hook-form'
import { INVOICE_META, TAX_RATES, TAX_RATES_META } from '../config/rules'
import { Field } from '../components/Field'
import { fieldError } from '../components/fieldError'
import { IssueList } from '../components/IssueList'
import { PrintButton } from '../components/PrintButton'
import { SourceNote } from '../components/SourceNote'
import { useDraftForm } from '../hooks/useDraftForm'
import { ROUNDING, checkInvoice, emptyInvoice, emptyItem, invoiceSchema, type InvoiceInput } from '../lib/invoice'
import { checkRegistrationNumber } from '../lib/registrationNumber'
import { InvoiceSheet } from './InvoiceSheet'

const REG_CLASS = { empty: 'info', 'bad-format': 'error', 'checkdigit-ok': 'ok', 'checkdigit-ng': 'warning' } as const

export function InvoicePage() {
  const { form, values, savedAt, resetDraft } = useDraftForm<InvoiceInput>('invoice', invoiceSchema, emptyInvoice)
  const { register, control, formState } = form
  const { fields, append, remove } = useFieldArray({ control, name: 'items' })
  const errors = formState.errors as Record<string, unknown>
  const inv: InvoiceInput = { ...emptyInvoice(), ...values, items: (values.items ?? []).map((i) => ({ ...emptyItem(), ...i })) }
  const issues = checkInvoice(inv)
  const errorCount = issues.filter((i) => i.severity === 'error').length
  const reg = checkRegistrationNumber(inv.registrationNumber)
  const f = (name: keyof InvoiceInput) => ({ name, issues, formatError: fieldError(errors, name) })
  const itemIssue = (idx: number, key: string) => issues.some((i) => i.field === `items.${idx}.${key}`)

  return (
    <div className="page">
      <h1>適格請求書（インボイス）</h1>
      <p className="lead">記載事項（消費税法57条の4第1項の6項目）を満たしているかチェックしながら請求書を作ります。税率ごとの合計と消費税額は自動で計算します。</p>
      <div className="two-col">
        <form className="card form no-print" onSubmit={(e) => e.preventDefault()} noValidate>
          <fieldset>
            <legend>発行者（あなた）</legend>
            <Field {...f('issuerName')} label="氏名または名称（記載事項1）" required>
              <input id="issuerName" {...register('issuerName')} placeholder="山田デザイン 山田花子" />
            </Field>
            <Field {...f('registrationNumber')} label="登録番号（記載事項1）" required>
              <input id="registrationNumber" {...register('registrationNumber')} placeholder="T1234567890123" autoComplete="off" />
              {reg.status !== 'empty' && <p className={`msg msg--${REG_CLASS[reg.status]}`}>{reg.message}</p>}
            </Field>
            <Field {...f('issuerAddress')} label="住所・連絡先（任意）">
              <textarea id="issuerAddress" rows={2} {...register('issuerAddress')} />
            </Field>
          </fieldset>
          <fieldset>
            <legend>宛先と日付</legend>
            <Field {...f('buyerName')} label="宛先（交付を受ける事業者の名称・記載事項6）" required>
              <input id="buyerName" {...register('buyerName')} placeholder="株式会社サンプル" />
            </Field>
            <Field {...f('transactionDate')} label="取引年月日（記載事項2）" required hint="月まとめで請求する場合は期間を入力。">
              <div className="row">
                <input id="transactionDate" type="date" aria-label="取引年月日または期間の開始日" {...register('transactionDate')} />
                <span>〜</span>
                <input id="transactionDateEnd" type="date" aria-label="期間の終了日（任意）" {...register('transactionDateEnd')} />
              </div>
            </Field>
            <div className="grid-2">
              <Field {...f('issueDate')} label="請求日">
                <input id="issueDate" type="date" {...register('issueDate')} />
              </Field>
              <Field {...f('invoiceNumber')} label="請求書番号（任意）">
                <input id="invoiceNumber" {...register('invoiceNumber')} />
              </Field>
            </div>
          </fieldset>
          <fieldset id="f-items">
            <legend>明細（記載事項3〜5）</legend>
            <div className="grid-2">
              <div className="field">
                <label htmlFor="priceMode">単価の入力</label>
                <select id="priceMode" {...register('priceMode')}>
                  <option value="excluded">税抜で入力</option>
                  <option value="included">税込で入力</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="rounding">消費税の端数処理</label>
                <select id="rounding" {...register('rounding')}>
                  {Object.entries(ROUNDING).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <p className="hint">端数処理は「1枚の請求書につき税率ごとに1回」です（品目ごとに丸めて合計するのは不可）。</p>
            <ol className="items">
              {fields.map((fld, idx) => (
                <li key={fld.id} className="item">
                  <div className={`field${itemIssue(idx, 'description') ? ' field--error' : ''}`} id={`f-items.${idx}.description`}>
                    <label htmlFor={`items.${idx}.description`}>内容</label>
                    <input id={`items.${idx}.description`} {...register(`items.${idx}.description`)} placeholder="ロゴデザイン一式" />
                  </div>
                  <div className="item__nums">
                    <div className="field">
                      <label htmlFor={`items.${idx}.quantity`}>数量</label>
                      <input id={`items.${idx}.quantity`} inputMode="decimal" {...register(`items.${idx}.quantity`)} />
                    </div>
                    <div className={`field${itemIssue(idx, 'unitPrice') ? ' field--error' : ''}`} id={`f-items.${idx}.unitPrice`}>
                      <label htmlFor={`items.${idx}.unitPrice`}>単価</label>
                      <input id={`items.${idx}.unitPrice`} inputMode="numeric" {...register(`items.${idx}.unitPrice`)} />
                    </div>
                    <div className="field">
                      <label htmlFor={`items.${idx}.rate`}>税率</label>
                      <select id={`items.${idx}.rate`} {...register(`items.${idx}.rate`)}>
                        {Object.values(TAX_RATES).map((r) => (
                          <option key={r.key} value={r.key}>
                            {r.percent}%{r.key === 'reduced' ? '（軽減）' : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                    <button type="button" className="btn btn--ghost btn--small" onClick={() => remove(idx)} aria-label={`明細${idx + 1}行目を削除`}>
                      削除
                    </button>
                  </div>
                </li>
              ))}
            </ol>
            <button type="button" className="btn btn--secondary" onClick={() => append(emptyItem())}>
              ＋ 明細を追加
            </button>
          </fieldset>
          <fieldset>
            <legend>その他（任意）</legend>
            <Field {...f('paymentDueDate')} label="お支払期限">
              <input id="paymentDueDate" type="date" {...register('paymentDueDate')} />
            </Field>
            <Field {...f('bankInfo')} label="振込先">
              <textarea id="bankInfo" rows={2} {...register('bankInfo')} placeholder="〇〇銀行 △△支店 普通 1234567 ヤマダハナコ" />
            </Field>
            <Field {...f('notes')} label="備考">
              <textarea id="notes" rows={2} {...register('notes')} />
            </Field>
          </fieldset>
          <div className="form-actions">
            <span className="muted small">{savedAt ? `下書きを保存しました（${savedAt.toLocaleTimeString('ja-JP')}）` : '入力は自動でこの端末に下書き保存されます'}</span>
            <button type="button" className="btn btn--ghost" onClick={() => confirm('下書きを消して初期状態に戻しますか？') && resetDraft()}>
              下書きを消す
            </button>
          </div>
        </form>
        <div className="preview">
          <IssueList issues={issues} okText="適格請求書の記載事項はすべて満たしています。" />
          <PrintButton errorCount={errorCount} />
          <div className="sheet-wrap">
            <InvoiceSheet inv={inv} />
          </div>
          <SourceNote meta={INVOICE_META} title="記載事項の根拠" />
          <SourceNote meta={TAX_RATES_META} title="税率の根拠" />
        </div>
      </div>
    </div>
  )
}
