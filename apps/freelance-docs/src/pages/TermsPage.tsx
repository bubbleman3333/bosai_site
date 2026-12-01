import { FREELANCE_META } from '../config/rules'
import { Field } from '../components/Field'
import { fieldError } from '../components/fieldError'
import { IssueList } from '../components/IssueList'
import { PrintButton } from '../components/PrintButton'
import { SourceNote } from '../components/SourceNote'
import { useDraftForm } from '../hooks/useDraftForm'
import {
  NON_CASH_REQUIREMENTS,
  PAYMENT_METHODS,
  UNFIXABLE_FIELDS,
  checkTerms,
  emptyTerms,
  termsSchema,
  type TermsInput,
  type UnfixableKey,
} from '../lib/freelanceTerms'
import { TermsSheet } from './TermsSheet'
import { PartyPicker, SavePartyButton } from '../components/BookTools'
import { useToast } from '../hooks/useToast'
import { RecordIssue } from '../components/RecordIssue'
import { navigate } from '../hooks/useHashRoute'
import { useBook } from '../hooks/useBook'
import { track } from '../lib/analytics'
import { setFlash } from '../lib/flash'
import { emptyInvoice } from '../lib/invoice'
import { hasDraft, loadDraft, saveDraft } from '../lib/storage'
import { termsToInvoice } from '../lib/termsToInvoice'

/** 明示書から請求書の下書きを作り、請求書タブへ移る。上書きを断ったら何もしない */
function makeInvoice(t: TermsInput, profile: ReturnType<typeof useBook>['profile']) {
  if (hasDraft('invoice')) {
    const cur = loadDraft('invoice', emptyInvoice())
    const blank = JSON.stringify(cur) === JSON.stringify(emptyInvoice())
    if (!blank && !confirm('請求書の下書きがあります。明示書の内容で上書きしますか？')) return false
  }
  const inv = termsToInvoice(t, profile)
  if (!saveDraft('invoice', inv)) return false
  const msgs = ['明示書から作成しました。金額・税率・登録番号を確認してください。']
  if (t.expenses.trim()) msgs.push('経費は明細に含めていません。必要なら明細を追加してください。')
  setFlash(...msgs)
  track('terms_to_invoice')
  navigate('invoice')
  return true
}

export function TermsPage() {
  const { form, values, savedAt, resetDraft } = useDraftForm<TermsInput>('terms', termsSchema, emptyTerms)
  const { register, formState, setValue } = form
  const { profile, parties, reload } = useBook()
  const toast = useToast()
  const setV = (name: 'clientName' | 'freelancerName', v: string) => setValue(name, v, { shouldDirty: true, shouldValidate: true })
  const errors = formState.errors as Record<string, unknown>
  const t = { ...emptyTerms(), ...values, unfixed: values.unfixed ?? [] }
  const issues = checkTerms(t)
  const errorCount = issues.filter((i) => i.severity === 'error').length
  const unfixed = new Set(t.unfixed)
  const f = (name: keyof TermsInput) => ({ name, issues, formatError: fieldError(errors, name) })
  const unfix = (k: UnfixableKey) => (
    <label className="check check--inline">
      <input type="checkbox" value={k} {...register('unfixed')} /> 未定
    </label>
  )
  const nonCash = NON_CASH_REQUIREMENTS[t.paymentMethod]

  return (
    <div className="page">
      <h1>取引条件明示書（フリーランス法）</h1>
      <p className="lead">
        フリーランスに業務を委託するとき、直ちに明示しなければならない取引条件（法3条）を入力し、漏れをチェックして書面にします。
      </p>
      <div className="two-col">
        <form className="card form no-print" onSubmit={(e) => e.preventDefault()} noValidate>
          <fieldset>
            <legend>当事者</legend>
            <Field {...f('clientName')} label="委託事業者（発注者）の名称" required>
              <input id="clientName" {...register('clientName')} placeholder="株式会社サンプル" />
              <div className="field-tools">
                <PartyPicker parties={parties} onPick={(p) => setV('clientName', p.name)} label="発注者を台帳から入れる" />
                <SavePartyButton name={t.clientName} parties={parties} onSaved={(m, ok) => { toast.show(m, ok); reload() }} />
              </div>
            </Field>
            <Field {...f('freelancerName')} label="フリーランス（受託者）の名称" required hint="氏名・屋号・ペンネームなど、相手を識別できる名称で可。">
              <input id="freelancerName" {...register('freelancerName')} placeholder="山田デザイン" />
              {profile.name && (
                <div className="field-tools">
                  <button type="button" className="btn btn--ghost btn--small" onClick={() => setV('freelancerName', profile.name)}>
                    自分の情報を入れる
                  </button>
                </div>
              )}
            </Field>
            <Field {...f('commissionDate')} label="業務委託をした日（合意した日）" required>
              <input id="commissionDate" type="date" {...register('commissionDate')} />
            </Field>
          </fieldset>

          <fieldset>
            <legend>給付</legend>
            <Field {...f('content')} label="給付の内容" required={!unfixed.has('content')} hint="品目・数量・仕様・作業内容など。知的財産権を譲渡・許諾させる場合はその範囲も。">
              <textarea id="content" rows={3} {...register('content')} placeholder="ロゴデザイン一式（案3点、修正2回まで）" />
              {unfix('content')}
            </Field>
            <Field {...f('deliveryDate')} label="給付の期日（納期・役務の提供日）" required={!unfixed.has('deliveryDate')} hint="期間で定める場合は終了日も入力。">
              <div className="row">
                <input id="deliveryDate" type="date" aria-label="開始日または期日" {...register('deliveryDate')} />
                <span>〜</span>
                <input id="deliveryDateEnd" type="date" aria-label="期間の終了日（任意）" {...register('deliveryDateEnd')} />
              </div>
              {unfix('deliveryDate')}
            </Field>
            <Field {...f('deliveryPlace')} label="給付の場所" hint="電子データの納品ならメールアドレスや共有フォルダなど。">
              <input id="deliveryPlace" {...register('deliveryPlace')} placeholder="メール納品（design@example.com）" />
              {unfix('deliveryPlace')}
            </Field>
            <Field {...f('receivedDate')} label="実際に給付を受領した日（任意）" hint="入力すると支払期日の60日判定はこの日から数えます。未入力なら給付の期日（期間の終了日）で判定します。">
              <input id="receivedDate" type="date" {...register('receivedDate')} />
            </Field>
            <div className="field">
              <label className="check">
                <input type="checkbox" {...register('hasInspection')} /> 検査をする
              </label>
            </div>
            {t.hasInspection && (
              <Field {...f('inspectionDate')} label="検査を完了する期日" required={!unfixed.has('inspectionDate')}>
                <input id="inspectionDate" type="date" {...register('inspectionDate')} />
                {unfix('inspectionDate')}
              </Field>
            )}
          </fieldset>

          <fieldset>
            <legend>報酬と支払</legend>
            <Field {...f('rewardAmount')} label="報酬の額（円）" required={!unfixed.has('reward')} hint="金額を決めにくい場合は算定方法でも可。">
              <div className="row">
                <input id="rewardAmount" inputMode="numeric" {...register('rewardAmount')} placeholder="100,000" />
                <select aria-label="税の扱い" {...register('rewardTaxIncluded')}>
                  <option value="excluded">税抜</option>
                  <option value="included">税込（内税）</option>
                </select>
              </div>
              <input aria-label="算定方法" {...register('rewardFormula')} placeholder="算定方法（例: 時給3,000円×実働時間）" />
              {unfix('reward')}
            </Field>
            <Field {...f('expenses')} label="費用の負担（任意）" hint="交通費・素材費などを発注者が負担する場合。">
              <input id="expenses" {...register('expenses')} placeholder="交通費は実費を別途支払う" />
            </Field>
            <Field {...f('paymentDueDate')} label="支払期日" required={!unfixed.has('paymentDueDate')} hint="給付を受領した日を1日目として60日以内のできる限り短い期間内の、具体的な日付。">
              <input id="paymentDueDate" type="date" {...register('paymentDueDate')} />
              {unfix('paymentDueDate')}
            </Field>
            <Field {...f('paymentMethod')} label="支払方法">
              <select id="paymentMethod" {...register('paymentMethod')}>
                {Object.entries(PAYMENT_METHODS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </Field>
            {nonCash && (
              <Field {...f('paymentMethodDetail')} label={`${PAYMENT_METHODS[t.paymentMethod]}に関する事項`} required hint={`記載すること: ${nonCash}`}>
                <textarea id="paymentMethodDetail" rows={2} {...register('paymentMethodDetail')} />
              </Field>
            )}
          </fieldset>

          <fieldset>
            <legend>再委託の30日特例（任意）</legend>
            <div className="field">
              <label className="check">
                <input type="checkbox" {...register('isResubcontract')} /> 再委託の30日特例を使う
              </label>
              <p className="hint">
                元の発注者から受けた業務をフリーランスに再委託する場合、「再委託である旨・元委託者の名称・元委託の支払期日」を明示すれば、支払期日を元委託支払期日から30日以内で定められます。
              </p>
            </div>
            {t.isResubcontract && (
              <>
                <Field {...f('originalClientName')} label="元委託者の名称" required>
                  <input id="originalClientName" {...register('originalClientName')} />
                </Field>
                <Field {...f('originalPaymentDueDate')} label="元委託業務の対価の支払期日" required>
                  <input id="originalPaymentDueDate" type="date" {...register('originalPaymentDueDate')} />
                </Field>
              </>
            )}
          </fieldset>

          {unfixed.size > 0 && (
            <fieldset>
              <legend>未定事項</legend>
              <p className="hint">
                未定: {t.unfixed.map((k) => UNFIXABLE_FIELDS[k]).join('、')}。正当な理由がある場合に限り、後から補充して明示できます。
              </p>
              <Field {...f('unfixedReason')} label="内容を定められない理由" required>
                <textarea id="unfixedReason" rows={2} {...register('unfixedReason')} />
              </Field>
              <Field {...f('unfixedPlannedDate')} label="内容を定める予定期日" required>
                <input id="unfixedPlannedDate" type="date" {...register('unfixedPlannedDate')} />
              </Field>
            </fieldset>
          )}

          <fieldset>
            <legend>その他</legend>
            <Field {...f('notes')} label="備考（任意）" hint="共通事項（あらかじめ示した取引条件）を参照する場合などに。">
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
          <IssueList issues={issues} okText="法定の明示事項はすべて記入されています。" />
          {toast.node}
          <PrintButton errorCount={errorCount} />
          <div className="btn-row no-print">
            <button type="button" className="btn btn--secondary" onClick={() => makeInvoice(t, profile)}>
              この内容で請求書を作る
            </button>
          </div>
          <RecordIssue kind="terms" counterpart={t.freelancerName || t.clientName} docDate={t.commissionDate} snapshot={t} />
          <div className="sheet-wrap">
            <TermsSheet t={t} />
          </div>
          <div className="card no-print small">
            <p>
              明示は、書面の交付か、メール・SMS・SNSのメッセージ・チャットなど<strong>相手を特定して送る方法</strong>で行う必要があります（口頭のみは不可）。このPDFを相手に送って初めて明示になります。電磁的方法で明示した後に相手から書面を求められたら、原則として遅滞なく書面を交付します。
            </p>
            <p className="muted">このツールはフリーランス法の明示事項だけを扱います。中小受託取引適正化法（取適法）の明示には対応していません。</p>
          </div>
          <SourceNote meta={FREELANCE_META} />
        </div>
      </div>
    </div>
  )
}
