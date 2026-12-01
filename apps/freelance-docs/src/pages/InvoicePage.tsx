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
import { useState } from 'react'
import { ItemPicker, PartyPicker, SavePartyButton } from '../components/BookTools'
import { useToast } from '../hooks/useToast'
import { hasProfile } from '../lib/store'
import { Notice } from '../components/Notice'
import { RecordIssue } from '../components/RecordIssue'
import { WITHHOLDING_META } from '../config/rules'
import { useBook } from '../hooks/useBook'
import { track } from '../lib/analytics'
import { invoiceToCsvRows } from '../lib/csv'
import { downloadCsv } from '../lib/download'
import { consumeFlash } from '../lib/flash'
import { calcInvoiceTotals } from '../lib/invoice'

const REG_CLASS = { empty: 'info', 'bad-format': 'error', 'checkdigit-ok': 'ok', 'checkdigit-ng': 'warning' } as const

export function InvoicePage() {
  const { form, values, savedAt, resetDraft } = useDraftForm<InvoiceInput>('invoice', invoiceSchema, emptyInvoice)
  const { register, control, formState, setValue } = form
  const { fields, append, remove } = useFieldArray({ control, name: 'items' })
  const { profile, parties, items: presets, reload } = useBook()
  const [flash, setFlashState] = useState<string[]>(consumeFlash)
  const toast = useToast()
  const set = (name: 'buyerName' | 'issuerName' | 'registrationNumber' | 'issuerAddress' | 'bankInfo', v: string) =>
    setValue(name, v, { shouldDirty: true, shouldValidate: true })
  const fillProfile = () => {
    if (profile.name) set('issuerName', profile.name)
    if (profile.registrationNumber) set('registrationNumber', profile.registrationNumber)
    if (profile.address) set('issuerAddress', profile.address)
    if (profile.bankInfo) set('bankInfo', profile.bankInfo)
    toast.show('自分の情報を入れました。')
  }
  const errors = formState.errors as Record<string, unknown>
  const inv: InvoiceInput = { ...emptyInvoice(), ...values, items: (values.items ?? []).map((i) => ({ ...emptyItem(), ...i })) }
  const issues = checkInvoice(inv)
  const errorCount = issues.filter((i) => i.severity === 'error').length
  const totals = calcInvoiceTotals(inv)
  const reg = checkRegistrationNumber(inv.registrationNumber)
  const f = (name: keyof InvoiceInput) => ({ name, issues, formatError: fieldError(errors, name) })
  const itemIssue = (idx: number, key: string) => issues.some((i) => i.field === `items.${idx}.${key}`)

  return (
    <div className="page">
      <h1>適格請求書（インボイス）</h1>
      <p className="lead">記載事項（消費税法57条の4第1項の6項目）を満たしているかチェックしながら請求書を作ります。税率ごとの合計と消費税額は自動で計算します。</p>
      {flash.length > 0 && (
        <Notice kind="info" onClose={() => setFlashState([])}>
          {flash.map((m) => (
            <p key={m}>{m}</p>
          ))}
        </Notice>
      )}
      <div className="two-col">
        <form className="card form no-print" onSubmit={(e) => e.preventDefault()} noValidate>
          <fieldset>
            <legend>発行者（あなた）</legend>
            {hasProfile(profile) && (
              <div className="field-tools field-tools--top">
                <button type="button" className="btn btn--secondary btn--small" onClick={fillProfile}>
                  自分の情報を入れる
                </button>
              </div>
            )}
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
              <div className="field-tools">
                <PartyPicker parties={parties} onPick={(p) => set('buyerName', p.name)} label="宛先を台帳から入れる" />
                <SavePartyButton name={inv.buyerName} parties={parties} onSaved={(m, ok) => { toast.show(m, ok); reload() }} />
              </div>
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
            <div className="btn-row">
              <button type="button" className="btn btn--secondary" onClick={() => append(emptyItem())}>
                ＋ 明細を追加
              </button>
              <ItemPicker
                items={presets}
                onPick={(p) => append({ description: p.description, quantity: '1', unitPrice: p.unitPrice, rate: p.rate })}
              />
            </div>
          </fieldset>
          <fieldset>
            <legend>見た目と源泉徴収</legend>
            <div className="grid-2">
              <div className="field">
                <label htmlFor="template">テンプレート</label>
                <select id="template" {...register('template')}>
                  <option value="standard">標準</option>
                  <option value="simple">シンプル（合計を大きく）</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="withholding">源泉徴収</label>
                <select id="withholding" {...register('withholding')}>
                  <option value="none">差し引かない</option>
                  <option value="on">差し引く（税抜合計に10.21%等）</option>
                </select>
              </div>
            </div>
            {inv.withholding === 'on' && (
              <p className="hint">
                報酬が源泉徴収の対象かどうかは判定しません。2027年（令和9年）以後に支払われる分の税率は未確認です。
              </p>
            )}
            {(profile.logo || profile.seal) ? (
              <div className="field">
                {profile.logo && (
                  <label className="check">
                    <input type="checkbox" {...register('showLogo')} /> ロゴを表示
                  </label>
                )}
                {profile.seal && (
                  <label className="check">
                    <input type="checkbox" {...register('showSeal')} /> 印影を表示
                  </label>
                )}
              </div>
            ) : (
              <p className="hint">
                ロゴ・印影は<a href="#/book">台帳</a>の「自分の情報」で登録できます。
              </p>
            )}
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
          {toast.node}
          <PrintButton errorCount={errorCount} />
          <div className="btn-row no-print">
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() => {
                track('csv_export')
                downloadCsv(`invoice-${inv.invoiceNumber || inv.issueDate || 'draft'}.csv`, invoiceToCsvRows(inv))
              }}
            >
              明細をCSVで保存
            </button>
          </div>
          <RecordIssue kind="invoice" counterpart={inv.buyerName} docDate={inv.issueDate || inv.transactionDate} total={totals.netPayable} snapshot={inv} />
          <div className="sheet-wrap">
            <InvoiceSheet inv={inv} logo={inv.showLogo ? profile.logo : undefined} seal={inv.showSeal ? profile.seal : undefined} />
          </div>
          <SourceNote meta={INVOICE_META} title="記載事項の根拠" />
          <SourceNote meta={TAX_RATES_META} title="税率の根拠" />
          {inv.withholding === 'on' && <SourceNote meta={WITHHOLDING_META} title="源泉徴収の根拠" />}
        </div>
      </div>
    </div>
  )
}
