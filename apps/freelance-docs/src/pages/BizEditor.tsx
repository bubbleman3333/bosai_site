import { useMemo, useRef, useState } from 'react'
import { Field } from '../components/Field'
import { IssueList } from '../components/IssueList'
import { Notice } from '../components/Notice'
import { PrintPreview } from '../components/PrintPreview'
import { SavedIndicator, Section, StatusSelect } from '../components/EditorBits'
import { SourceNote } from '../components/SourceNote'
import { PageTitle } from '../components/PageTitle'
import { INVOICE_META, TAX_RATES_META, WITHHOLDING_META } from '../config/rules'
import { useBook } from '../hooks/useBook'
import { useDocEditor } from '../hooks/useDocEditor'
import { navigate } from '../hooks/useHashRoute'
import { useShortcuts } from '../hooks/useShortcuts'
import { notify, useDocs, useSettings } from '../hooks/useStore'
import { useToast } from '../hooks/useToast'
import { track } from '../lib/analytics'
import {
  COLORS,
  COLOR_LABEL,
  HONORIFICS,
  MARGINS,
  MARGIN_MM,
  RECEIPT_METHODS,
  billedAmount,
  checkBizDoc,
  withProfile,
  needsRevenueStamp,
  normalizeBizDoc,
  normalizeNumberInput,
  type BizDoc,
} from '../lib/bizdoc'
import { invoiceToCsvRows } from '../lib/csv'
import { HOLIDAY_SHIFT } from '../lib/dates'
import { KIND_META, type BizKind } from '../lib/docKinds'
import { convertDoc, deleteDocs, duplicateDoc, newBizDoc, relatedDocs, suggestNumber } from '../lib/docs'
import { saveItems, upsertParty, newId, ITEM_LIMIT, loadItems, type DocRecord } from '../lib/store'
import { downloadCsv } from '../lib/download'
import { ITEM_RATES, ITEM_RATE_LABEL, ROUNDING, TEMPLATES, calcInvoiceTotals, emptyItem, lineAmount, type InvoiceItem } from '../lib/invoice'
import { PAYMENT_TERMS, calcDueDate } from '../lib/paymentTerms'
import { checkRegistrationNumber } from '../lib/registrationNumber'
import { formatDateJa, formatYen } from '../lib/text'
import { withholdingBreakdown } from '../lib/withholding'
import { DocSheet } from './DocSheet'

const REG_CLASS = { empty: 'info', 'bad-format': 'error', 'checkdigit-ok': 'ok', 'checkdigit-ng': 'warning' } as const

/** 日付・支払条件が変わったら支払期日を計算し直す */
function derive(prev: BizDoc, next: BizDoc, shift: 'none' | 'before' | 'after'): BizDoc {
  if (next.kind !== 'invoice' || !next.paymentTerms) return next
  const changed = prev.paymentTerms !== next.paymentTerms || prev.issueDate !== next.issueDate || prev.transactionDate !== next.transactionDate || prev.transactionDateEnd !== next.transactionDateEnd
  if (!changed) return next
  const due = calcDueDate({ termId: next.paymentTerms, issueDate: next.issueDate, transactionDate: next.transactionDate, transactionDateEnd: next.transactionDateEnd, shift })
  return due ? { ...next, paymentDueDate: due } : next
}

export function BizEditor({ kind, record }: { kind: BizKind; record: DocRecord | null }) {
  const docs = useDocs()
  const [settings] = useSettings()
  const { profile, parties, items: presets, reload } = useBook()
  const toast = useToast()
  const [afterPrint, setAfterPrint] = useState(false)
  const ed = useDocEditor<BizDoc>(kind, record, () => (record ? normalizeBizDoc(record.data, kind) : withProfile(newBizDoc(kind, docs, settings), profile)))
  const doc = ed.data
  const meta = KIND_META[kind]
  const issues = checkBizDoc(doc)
  const totals = calcInvoiceTotals(doc)
  const reg = checkRegistrationNumber(doc.registrationNumber)
  const lastAdded = useRef<number | null>(null)

  const set = <K extends keyof BizDoc>(k: K, v: BizDoc[K]) => ed.update((d) => derive(d, { ...d, [k]: v }, settings.holidayShift), String(k))
  const setItem = (idx: number, patch: Partial<InvoiceItem>, key: string) =>
    ed.update((d) => ({ ...d, items: d.items.map((it, i) => (i === idx ? { ...it, ...patch } : it)) }), `items.${idx}.${key}`)
  const addItem = (it: InvoiceItem = emptyItem()) => {
    lastAdded.current = doc.items.length
    ed.update((d) => ({ ...d, items: [...d.items, it] }))
    window.setTimeout(() => document.getElementById(`items.${lastAdded.current}.description`)?.focus(), 30)
  }
  const removeItem = (idx: number) => ed.update((d) => ({ ...d, items: d.items.length > 1 ? d.items.filter((_, i) => i !== idx) : [emptyItem()] }))
  const moveItem = (idx: number, dir: -1 | 1) =>
    ed.update((d) => {
      const j = idx + dir
      if (j < 0 || j >= d.items.length) return d
      const items = [...d.items]
      ;[items[idx], items[j]] = [items[j], items[idx]]
      return { ...d, items }
    })

  const otherDraft = useMemo(
    () => (record ? undefined : docs.find((d) => d.kind === kind && d.status === 'draft' && d.id !== ed.rec?.id)),
    [docs, kind, record, ed.rec?.id],
  )
  const lastIssued = useMemo(() => docs.find((d) => d.kind === kind && d.status !== 'draft' && d.id !== ed.rec?.id), [docs, kind, ed.rec?.id])
  const dupNumber = doc.invoiceNumber.trim() && docs.some((d) => d.kind === kind && d.id !== ed.rec?.id && d.number === doc.invoiceNumber.trim())
  const related = ed.rec ? relatedDocs(ed.rec.id, docs) : []

  const pickParty = (name: string) => {
    const p = parties.find((x) => x.name === name)
    ed.update((d) => {
      let next: BizDoc = { ...d, buyerName: name }
      if (p) {
        next = { ...next, buyerHonorific: p.honorific, buyerAddress: p.address }
        if (p.paymentTerms && (kind === 'invoice' || kind === 'quote' || kind === 'order')) next.paymentTerms = p.paymentTerms
      }
      return derive(d, next, settings.holidayShift)
    }, 'buyerName')
  }
  const pickItem = (idx: number, desc: string) => {
    const p = presets.find((x) => x.description === desc)
    setItem(idx, p ? { description: desc, unitPrice: p.unitPrice, unit: p.unit, rate: p.rate } : { description: desc }, 'description')
  }
  const saveItemPreset = (it: InvoiceItem) => {
    const list = loadItems()
    if (!it.description.trim()) return
    const i = list.findIndex((x) => x.description === it.description.trim())
    const preset = { id: i >= 0 ? list[i].id : newId(), description: it.description.trim(), unitPrice: it.unitPrice, unit: it.unit, rate: it.rate }
    if (i < 0 && list.length >= ITEM_LIMIT) return toast.show(`品目は${ITEM_LIMIT}件までです。`, false)
    if (i >= 0) list[i] = preset
    else list.push(preset)
    toast.show(saveItems(list) ? `「${preset.description}」を品目に登録しました。` : '保存できませんでした。', true)
    reload()
  }
  const saveParty = () => {
    const n = doc.buyerName.trim()
    if (!n) return
    const exists = parties.find((p) => p.name === n)
    const r = upsertParty({ id: exists?.id, name: n, address: doc.buyerAddress, memo: exists?.memo ?? '', honorific: doc.buyerHonorific, contact: exists?.contact ?? '', paymentTerms: doc.paymentTerms || exists?.paymentTerms || '' })
    toast.show(r === 'limit' ? '取引先は200件までです。' : r === 'failed' ? '保存できませんでした。' : `「${n}」を取引先に${r === 'added' ? '登録' : '更新'}しました。`, r === 'added' || r === 'updated')
    reload()
  }
  const renumber = () => set('invoiceNumber', suggestNumber(kind, doc.issueDate, docs, settings, ed.rec?.id))
  const fillProfile = () => {
    ed.update((d) => ({ ...d, issuerName: profile.name || d.issuerName, registrationNumber: profile.registrationNumber || d.registrationNumber, issuerAddress: profile.address || d.issuerAddress, bankInfo: profile.bankInfo || d.bankInfo }))
    toast.show('自分の情報を入れました。')
  }
  const convert = (to: BizKind) => {
    const cur = ed.ensureSaved()
    if (!cur) return
    const r = convertDoc(cur.id, to)
    if (!r.ok) return toast.show(r.error, false)
    if (kind === 'quote' && (cur.status === 'draft' || cur.status === 'issued')) ed.patchRecord({ status: 'accepted' })
    notify()
    track('terms_to_invoice')
    navigate(`doc/${r.record.id}`)
  }
  const duplicate = () => {
    const cur = ed.ensureSaved()
    if (!cur) return
    const r = duplicateDoc(cur.id)
    if (!r.ok) return toast.show(r.error, false)
    notify()
    navigate(`doc/${r.record.id}`)
  }
  const startFrom = (src: DocRecord) => {
    const r = duplicateDoc(src.id)
    if (!r.ok) return toast.show(r.error, false)
    notify()
    navigate(`doc/${r.record.id}`)
  }
  const remove = () => {
    if (!ed.rec) return navigate('list')
    if (!confirm(`この${meta.label}を削除しますか？元に戻せません。`)) return
    deleteDocs([ed.rec.id])
    notify()
    navigate('list')
  }
  const print = () => {
    ed.save()
    track('print_click')
    window.print()
    if ((ed.rec?.status ?? 'draft') === 'draft') setAfterPrint(true)
  }

  useShortcuts({
    'mod+z': () => ed.undo(),
    'mod+shift+z': () => ed.redo(),
    'mod+y': () => ed.redo(),
    'mod+s': () => {
      ed.save()
      toast.show('保存しました。')
    },
    'mod+enter': () => addItem(),
  })

  const f = (name: string) => ({ name, issues })
  const itemIssue = (idx: number, key: string) => issues.some((i) => i.field === `items.${idx}.${key}`)
  const status = ed.rec?.status ?? 'draft'
  const showDue = kind === 'invoice'
  const showTx = kind === 'invoice' || kind === 'delivery' || kind === 'receipt'
  const marginMm = MARGIN_MM[doc.margin]

  return (
    <div className="page editor">
      <div className="editor__head no-print">
        <PageTitle>
          {meta.label}
          <span className="editor__number">{doc.invoiceNumber ? ` ${doc.invoiceNumber}` : ''}</span>
        </PageTitle>
        <div className="editor__toolbar" role="toolbar" aria-label="書類の操作">
          <StatusSelect kind={kind} value={status} onChange={(s) => ed.patchRecord({ status: s })} />
          <button type="button" className="btn btn--ghost btn--small" onClick={ed.undo} disabled={!ed.canUndo} aria-keyshortcuts="Control+Z" title="元に戻す（Ctrl＋Z）">
            ↶ 元に戻す
          </button>
          <button type="button" className="btn btn--ghost btn--small" onClick={ed.redo} disabled={!ed.canRedo} aria-keyshortcuts="Control+Shift+Z" title="やり直す（Ctrl＋Shift＋Z）">
            ↷ やり直す
          </button>
          <button type="button" className="btn btn--ghost btn--small" onClick={duplicate}>
            複製
          </button>
          <button type="button" className="btn btn--ghost btn--small" onClick={remove}>
            削除
          </button>
          <SavedIndicator savedAt={ed.savedAt} error={ed.error} persisted={!!ed.rec} />
        </div>
        {meta.convertTo.length > 0 && (
          <div className="editor__convert">
            <span className="small muted">この内容で作る:</span>
            {meta.convertTo.map((to) => (
              <button key={to} type="button" className={`btn btn--small ${to === 'invoice' ? 'btn--primary' : 'btn--secondary'}`} onClick={() => convert(to)}>
                {KIND_META[to].label}を作る →
              </button>
            ))}
          </div>
        )}
        {related.length > 1 && (
          <nav className="related-docs small" aria-label="関連する書類">
            関連:{' '}
            {related.map((r) => (
              <a key={r.id} href={`#/doc/${r.id}`} aria-current={r.id === ed.rec?.id ? 'page' : undefined}>
                {KIND_META[r.kind].label}
                {r.number ? ` ${r.number}` : ''}
              </a>
            ))}
          </nav>
        )}
      </div>
      {otherDraft && !ed.rec && (
        <Notice kind="info">
          作成中の{meta.label}があります（{otherDraft.counterpart || '宛先未記入'}・{formatDateJa(otherDraft.updatedAt.slice(0, 10))}更新）。{' '}
          <a href={`#/doc/${otherDraft.id}`}>続きを開く</a>
        </Notice>
      )}
      {afterPrint && status === 'draft' && (
        <Notice kind="info" onClose={() => setAfterPrint(false)}>
          印刷・PDF保存をしたら、状態を「{kind === 'invoice' ? '未入金' : '発行済み'}」にしておくと一覧で管理できます。{' '}
          <button type="button" className="btn btn--secondary btn--small" onClick={() => { ed.patchRecord({ status: 'issued' }); setAfterPrint(false) }}>
            {kind === 'invoice' ? '発行済み（未入金）にする' : '発行済みにする'}
          </button>
        </Notice>
      )}
      {toast.node}
      <div className="two-col">
        <form className="card form no-print" onSubmit={(e) => e.preventDefault()} noValidate aria-label={`${meta.label}の入力`}>
          {!ed.rec && lastIssued && (
            <div className="start-from">
              <button type="button" className="btn btn--secondary btn--small" onClick={() => startFrom(lastIssued)}>
                前回の{meta.label}（{lastIssued.counterpart || '宛先未記入'}）を複製して始める
              </button>
            </div>
          )}
          <Section title="宛先と日付">
            <Field {...f('buyerName')} label={kind === 'receipt' ? '宛名（任意）' : `${meta.partyLabel}${kind === 'invoice' ? '（記載事項6）' : ''}`} required={kind !== 'receipt'}>
              <div className="row row--grow">
                <input id="buyerName" list="dl-parties" value={doc.buyerName} onChange={(e) => pickParty(e.target.value)} placeholder="株式会社サンプル" autoComplete="off" />
                <select aria-label="敬称" value={doc.buyerHonorific} onChange={(e) => set('buyerHonorific', e.target.value as BizDoc['buyerHonorific'])}>
                  {HONORIFICS.map((h) => (
                    <option key={h} value={h}>
                      {h || '（なし）'}
                    </option>
                  ))}
                </select>
              </div>
              <datalist id="dl-parties">
                {parties.map((p) => (
                  <option key={p.id} value={p.name} />
                ))}
              </datalist>
              <div className="field-tools">
                {parties.length > 0 && <span className="hint">取引先の名前を入れると候補が出ます（{parties.length}件）</span>}
                <button type="button" className="btn btn--ghost btn--small" disabled={!doc.buyerName.trim()} onClick={saveParty}>
                  この宛先を取引先に登録
                </button>
              </div>
            </Field>
            {kind !== 'receipt' && (
              <Field {...f('buyerAddress')} label="宛先の住所・部署（任意）">
                <textarea id="buyerAddress" rows={2} value={doc.buyerAddress} onChange={(e) => set('buyerAddress', e.target.value)} />
              </Field>
            )}
            {kind !== 'receipt' && (
              <Field {...f('subject')} label="件名（任意）">
                <input id="subject" value={doc.subject} onChange={(e) => set('subject', e.target.value)} placeholder="ロゴデザイン制作" />
              </Field>
            )}
            <div className="grid-2">
              <Field {...f('issueDate')} label={meta.dateLabel}>
                <input id="issueDate" type="date" value={doc.issueDate} onChange={(e) => set('issueDate', e.target.value)} />
              </Field>
              <Field {...f('invoiceNumber')} label={`${meta.label}番号`} hint={dupNumber ? <span className="msg msg--warning">同じ番号の{meta.label}があります</span> : undefined}>
                <div className="row row--grow">
                  <input id="invoiceNumber" value={doc.invoiceNumber} onChange={(e) => set('invoiceNumber', e.target.value)} autoComplete="off" />
                  <button type="button" className="btn btn--ghost btn--small" onClick={renumber} title="採番のルール（設定）で次の番号を入れる">
                    自動採番
                  </button>
                </div>
              </Field>
            </div>
            {showTx && (
              <Field
                {...f('transactionDate')}
                label={kind === 'receipt' ? '受領日' : kind === 'delivery' ? '納品日（取引年月日）' : '取引年月日（記載事項2）'}
                required={kind === 'invoice'}
                hint={kind === 'invoice' ? '月まとめで請求する場合は期間を入力。' : undefined}
              >
                <div className="row">
                  <input id="transactionDate" type="date" aria-label={kind === 'receipt' ? '受領日' : '取引年月日または期間の開始日'} value={doc.transactionDate} onChange={(e) => set('transactionDate', e.target.value)} />
                  {kind !== 'receipt' && (
                    <>
                      <span>〜</span>
                      <input id="transactionDateEnd" type="date" aria-label="期間の終了日（任意）" value={doc.transactionDateEnd} onChange={(e) => set('transactionDateEnd', e.target.value)} />
                    </>
                  )}
                </div>
              </Field>
            )}
            {kind === 'quote' && (
              <Field {...f('validUntil')} label="有効期限">
                <input id="validUntil" type="date" value={doc.validUntil} onChange={(e) => set('validUntil', e.target.value)} />
              </Field>
            )}
            {kind === 'order' && (
              <div className="grid-2">
                <Field {...f('deliveryDate')} label="納期">
                  <input id="deliveryDate" type="date" value={doc.deliveryDate} onChange={(e) => set('deliveryDate', e.target.value)} />
                </Field>
                <Field {...f('deliveryPlace')} label="納品場所（任意）">
                  <input id="deliveryPlace" value={doc.deliveryPlace} onChange={(e) => set('deliveryPlace', e.target.value)} />
                </Field>
              </div>
            )}
            {(showDue || kind === 'quote' || kind === 'order') && (
              <div className="grid-2">
                <Field {...f('paymentTerms')} label="支払条件">
                  <select id="paymentTerms" value={doc.paymentTerms} onChange={(e) => set('paymentTerms', e.target.value)}>
                    <option value="">{showDue ? '期日を手で入力' : '指定しない'}</option>
                    {PAYMENT_TERMS.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </Field>
                {showDue && (
                  <Field
                    {...f('paymentDueDate')}
                    label="お支払期限"
                    hint={doc.paymentTerms ? `支払条件から自動で計算（銀行休業日: ${HOLIDAY_SHIFT[settings.holidayShift]}）` : undefined}
                  >
                    <input id="paymentDueDate" type="date" value={doc.paymentDueDate} onChange={(e) => ed.update((d) => ({ ...d, paymentDueDate: e.target.value, paymentTerms: '' }), 'paymentDueDate')} />
                  </Field>
                )}
              </div>
            )}
          </Section>

          <Section title={kind === 'invoice' ? '明細（記載事項3〜5）' : '明細'} id="f-items">
            <div className="grid-3">
              <div className="field">
                <label htmlFor="priceMode">単価の入力</label>
                <select id="priceMode" value={doc.priceMode} onChange={(e) => set('priceMode', e.target.value as BizDoc['priceMode'])}>
                  <option value="excluded">税抜で入力</option>
                  <option value="included">税込で入力</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="rounding">消費税の端数</label>
                <select id="rounding" value={doc.rounding} onChange={(e) => set('rounding', e.target.value as BizDoc['rounding'])}>
                  {Object.entries(ROUNDING).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <p className="hint">消費税は「1枚の書類につき税率ごとに1回」端数処理します。10%と8%（軽減）、対象外（立替金など）を混ぜられます。</p>
            <datalist id="dl-items">
              {presets.map((p) => (
                <option key={p.id} value={p.description} />
              ))}
            </datalist>
            <ol className="items">
              {doc.items.map((it, idx) => (
                <li key={idx} className="item">
                  <div className={`field item__desc${itemIssue(idx, 'description') ? ' field--error' : ''}`} id={`f-items.${idx}.description`}>
                    <label htmlFor={`items.${idx}.description`}>内容</label>
                    <input id={`items.${idx}.description`} list="dl-items" value={it.description} onChange={(e) => pickItem(idx, e.target.value)} placeholder="ロゴデザイン一式" autoComplete="off" />
                  </div>
                  <div className="item__nums">
                    <div className="field">
                      <label htmlFor={`items.${idx}.quantity`}>数量</label>
                      <input id={`items.${idx}.quantity`} inputMode="decimal" value={it.quantity} onChange={(e) => setItem(idx, { quantity: normalizeNumberInput(e.target.value) }, 'quantity')} />
                    </div>
                    <div className="field">
                      <label htmlFor={`items.${idx}.unit`}>単位</label>
                      <input id={`items.${idx}.unit`} value={it.unit} onChange={(e) => setItem(idx, { unit: e.target.value }, 'unit')} placeholder="式" />
                    </div>
                    <div className={`field${itemIssue(idx, 'unitPrice') ? ' field--error' : ''}`} id={`f-items.${idx}.unitPrice`}>
                      <label htmlFor={`items.${idx}.unitPrice`}>単価</label>
                      <input id={`items.${idx}.unitPrice`} inputMode="numeric" value={it.unitPrice} onChange={(e) => setItem(idx, { unitPrice: normalizeNumberInput(e.target.value) }, 'unitPrice')} />
                    </div>
                    <div className="field">
                      <label htmlFor={`items.${idx}.rate`}>税率</label>
                      <select id={`items.${idx}.rate`} value={it.rate} onChange={(e) => setItem(idx, { rate: e.target.value as InvoiceItem['rate'] }, 'rate')}>
                        {ITEM_RATES.map((r) => (
                          <option key={r} value={r}>
                            {ITEM_RATE_LABEL[r]}
                          </option>
                        ))}
                      </select>
                    </div>
                    <p className="item__amount" aria-label={`明細${idx + 1}行目の金額`}>
                      {formatYen(lineAmount(it))}
                    </p>
                  </div>
                  <div className="item__tools">
                    <button type="button" className="btn btn--ghost btn--icon" onClick={() => moveItem(idx, -1)} disabled={idx === 0} aria-label={`明細${idx + 1}行目を上へ`}>
                      ↑
                    </button>
                    <button type="button" className="btn btn--ghost btn--icon" onClick={() => moveItem(idx, 1)} disabled={idx === doc.items.length - 1} aria-label={`明細${idx + 1}行目を下へ`}>
                      ↓
                    </button>
                    <button type="button" className="btn btn--ghost btn--icon" onClick={() => saveItemPreset(it)} disabled={!it.description.trim()} aria-label={`明細${idx + 1}行目を品目に登録`} title="品目に登録">
                      ☆
                    </button>
                    <button type="button" className="btn btn--ghost btn--icon" onClick={() => removeItem(idx)} aria-label={`明細${idx + 1}行目を削除`}>
                      ×
                    </button>
                  </div>
                </li>
              ))}
            </ol>
            <div className="btn-row">
              <button type="button" className="btn btn--secondary" onClick={() => addItem()} aria-keyshortcuts="Control+Enter">
                ＋ 明細を追加
              </button>
              {presets.length > 0 && (
                <select
                  className="picker"
                  aria-label="品目から追加"
                  value=""
                  onChange={(e) => {
                    const p = presets.find((x) => x.id === e.target.value)
                    if (p) addItem({ description: p.description, quantity: '1', unit: p.unit, unitPrice: p.unitPrice, rate: p.rate })
                  }}
                >
                  <option value="">品目から追加…</option>
                  {presets.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.description}
                      {p.unitPrice ? `（${Number(p.unitPrice).toLocaleString('ja-JP')}円）` : ''}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <p className="totals-line" aria-live="polite">
              小計 {formatYen(totals.subtotalExcluded)} ／ 消費税 {formatYen(totals.totalTax)} ／ <strong>合計 {formatYen(totals.grandTotal)}</strong>
            </p>
          </Section>

          {(kind === 'invoice' || kind === 'quote') && (
            <Section title="源泉徴収">
              <div className="grid-2">
                <div className="field">
                  <label htmlFor="withholding">源泉徴収</label>
                  <select id="withholding" value={doc.withholding} onChange={(e) => set('withholding', e.target.value as BizDoc['withholding'])}>
                    <option value="none">差し引かない</option>
                    <option value="on">差し引く（10.21%、100万円超の部分は20.42%）</option>
                  </select>
                </div>
                {doc.withholding === 'on' && (
                  <div className="field" id="f-withholdingBase">
                    <label htmlFor="withholdingBase">対象にする金額</label>
                    <select id="withholdingBase" value={doc.withholdingBase} onChange={(e) => set('withholdingBase', e.target.value as BizDoc['withholdingBase'])}>
                      <option value="excluded">税抜（消費税を区分して記載）</option>
                      <option value="included">税込</option>
                    </select>
                  </div>
                )}
              </div>
              {doc.withholding === 'on' && <WithholdingDetail base={totals.withholdingBaseAmount} />}
              <p className="hint">報酬が源泉徴収の対象かどうか（デザイン料・原稿料など）は判定しません。対象外（立替金など）の明細は対象額に含めません。</p>
            </Section>
          )}

          {kind === 'receipt' && (
            <Section title="領収書の内容">
              <Field {...f('receiptFor')} label="但し書き">
                <input id="receiptFor" value={doc.receiptFor} onChange={(e) => set('receiptFor', e.target.value)} placeholder="ロゴデザイン制作費として" />
              </Field>
              <div className="field">
                <label htmlFor="receiptMethod">お支払方法</label>
                <select id="receiptMethod" value={doc.receiptMethod} onChange={(e) => set('receiptMethod', e.target.value as BizDoc['receiptMethod'])}>
                  {Object.entries(RECEIPT_METHODS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              {needsRevenueStamp(doc) && (
                <>
                  <label className="check">
                    <input type="checkbox" checked={doc.showStampBox} onChange={(e) => set('showStampBox', e.target.checked)} /> 収入印紙の貼付欄を表示
                  </label>
                  <p className="hint">
                    紙で渡す領収書は、受取金額（消費税額を区分していれば税抜）が5万円以上だと収入印紙が必要です。PDFをメールで送る場合は一般に不要とされています。
                  </p>
                </>
              )}
            </Section>
          )}

          <Section title="発行者（あなた）">
            <div className="field-tools field-tools--top">
              {(profile.name || profile.registrationNumber) && (
                <button type="button" className="btn btn--secondary btn--small" onClick={fillProfile}>
                  自分の情報を入れる
                </button>
              )}
              <a className="small" href="#/book">
                自分の情報・ロゴ・印影を登録する
              </a>
            </div>
            <Field {...f('issuerName')} label={`氏名または名称${kind === 'invoice' ? '（記載事項1）' : ''}`} required>
              <input id="issuerName" value={doc.issuerName} onChange={(e) => set('issuerName', e.target.value)} placeholder="山田デザイン 山田花子" />
            </Field>
            <Field {...f('registrationNumber')} label={`登録番号${kind === 'invoice' ? '（記載事項1）' : '（任意）'}`} required={kind === 'invoice'}>
              <input id="registrationNumber" value={doc.registrationNumber} onChange={(e) => set('registrationNumber', e.target.value)} placeholder="T1234567890123" autoComplete="off" />
              {reg.status !== 'empty' && <p className={`msg msg--${REG_CLASS[reg.status]}`}>{reg.message}</p>}
            </Field>
            <Field {...f('issuerAddress')} label="住所・連絡先（任意）">
              <textarea id="issuerAddress" rows={2} value={doc.issuerAddress} onChange={(e) => set('issuerAddress', e.target.value)} />
            </Field>
            {(kind === 'invoice' || kind === 'quote') && (
              <Field {...f('bankInfo')} label="振込先">
                <textarea id="bankInfo" rows={2} value={doc.bankInfo} onChange={(e) => set('bankInfo', e.target.value)} placeholder="〇〇銀行 △△支店 普通 1234567 ヤマダハナコ" />
              </Field>
            )}
            <Field {...f('notes')} label="備考（任意）">
              <textarea id="notes" rows={2} value={doc.notes} onChange={(e) => set('notes', e.target.value)} />
            </Field>
          </Section>

          <Section title="見た目と印刷">
            <div className="grid-2">
              <div className="field">
                <label htmlFor="template">テンプレート</label>
                <select id="template" value={doc.template} onChange={(e) => set('template', e.target.value as BizDoc['template'])}>
                  {Object.entries(TEMPLATES).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="margin">印刷の余白</label>
                <select id="margin" value={doc.margin} onChange={(e) => set('margin', e.target.value as BizDoc['margin'])}>
                  {Object.entries(MARGINS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="field">
              <span className="label" id="color-label">
                色
              </span>
              <div className="swatches" role="radiogroup" aria-labelledby="color-label">
                {Object.entries(COLORS).map(([k, v]) => (
                  <label key={k} className="swatch" title={COLOR_LABEL[k as keyof typeof COLORS]}>
                    <input type="radio" name="color" value={k} checked={doc.color === k} onChange={() => set('color', k as BizDoc['color'])} />
                    <span className="swatch__chip" style={{ background: v }} aria-hidden="true" />
                    <span className="swatch__label">{COLOR_LABEL[k as keyof typeof COLORS]}</span>
                  </label>
                ))}
              </div>
            </div>
            {profile.logo || profile.seal ? (
              <div className="field">
                {profile.logo && (
                  <label className="check">
                    <input type="checkbox" checked={doc.showLogo} onChange={(e) => set('showLogo', e.target.checked)} /> ロゴを表示
                  </label>
                )}
                {profile.seal && (
                  <label className="check">
                    <input type="checkbox" checked={doc.showSeal} onChange={(e) => set('showSeal', e.target.checked)} /> 印影を表示
                  </label>
                )}
              </div>
            ) : (
              <p className="hint">
                ロゴ・印影は<a href="#/book">取引先・自分の情報</a>の画面で登録できます。
              </p>
            )}
          </Section>

          {ed.rec && (
            <Section title="送付とメモ（この端末だけに保存）">
              <div className="grid-2">
                <div className="field">
                  <label htmlFor="sentAt">送付日</label>
                  <input id="sentAt" type="date" value={ed.rec.sentAt ?? ''} onChange={(e) => ed.patchRecord({ sentAt: e.target.value })} />
                </div>
                {status === 'paid' && (
                  <div className="field">
                    <label htmlFor="paidAt">入金日</label>
                    <input id="paidAt" type="date" value={ed.rec.paidAt ?? ''} onChange={(e) => ed.patchRecord({ paidAt: e.target.value })} />
                  </div>
                )}
              </div>
              <div className="field">
                <label htmlFor="docMemo">メモ（書面には出ません）</label>
                <input id="docMemo" value={ed.rec.memo} onChange={(e) => ed.patchRecord({ memo: e.target.value })} />
              </div>
            </Section>
          )}
        </form>

        <div className="preview">
          <IssueList issues={issues} okText={kind === 'invoice' ? '適格請求書の記載事項はすべて満たしています。' : '必要な項目は入力されています。'} />
          <div className="print-bar no-print">
            <button type="button" className="btn btn--primary" onClick={print} aria-keyshortcuts="Control+P">
              印刷・PDFで保存
            </button>
            {kind === 'invoice' && status === 'issued' && (
              <button type="button" className="btn btn--secondary" onClick={() => ed.patchRecord({ status: 'paid' })}>
                入金済みにする
              </button>
            )}
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => {
                track('csv_export')
                downloadCsv(`${kind}-${doc.invoiceNumber || doc.issueDate || 'draft'}.csv`, invoiceToCsvRows(doc))
              }}
            >
              明細をCSVで保存
            </button>
            <p className="hint">印刷ダイアログで「PDFに保存」を選ぶとPDFになります。「ヘッダーとフッター」はオフにしてください。</p>
          </div>
          <p className="preview__amount no-print">
            {meta.amountLabel}: <strong>{formatYen(billedAmount(doc))}</strong>
          </p>
          <PrintPreview marginMm={marginMm} label={`${meta.label}の印刷プレビュー`}>
            <DocSheet doc={doc} logo={doc.showLogo ? profile.logo : undefined} seal={doc.showSeal ? profile.seal : undefined} />
          </PrintPreview>
          {kind === 'invoice' && <SourceNote meta={INVOICE_META} title="記載事項の根拠" />}
          <SourceNote meta={TAX_RATES_META} title="税率の根拠" />
          {doc.withholding === 'on' && <SourceNote meta={WITHHOLDING_META} title="源泉徴収の根拠" />}
        </div>
      </div>
    </div>
  )
}

export function WithholdingDetail({ base }: { base: number }) {
  const b = withholdingBreakdown(base)
  return (
    <table className="mini-table" aria-label="源泉徴収税額の内訳">
      <tbody>
        <tr>
          <th scope="row">100万円以下の部分 × 10.21%</th>
          <td className="num">
            {formatYen(b.lowBase)} → {formatYen(Math.floor((b.lowBase * 1021) / 10000))}
          </td>
        </tr>
        {b.highBase > 0 && (
          <tr>
            <th scope="row">100万円を超える部分 × 20.42%</th>
            <td className="num">
              {formatYen(b.highBase)} → {formatYen(b.total - Math.floor((b.lowBase * 1021) / 10000))}
            </td>
          </tr>
        )}
        <tr>
          <th scope="row">源泉徴収税額（1円未満切り捨て）</th>
          <td className="num">
            <strong data-testid="withholding-total">{formatYen(b.total)}</strong>
          </td>
        </tr>
      </tbody>
    </table>
  )
}
