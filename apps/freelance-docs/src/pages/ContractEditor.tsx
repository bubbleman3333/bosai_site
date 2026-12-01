import { Field } from '../components/Field'
import { IssueList } from '../components/IssueList'
import { PrintPreview } from '../components/PrintPreview'
import { SavedIndicator, Section, StatusSelect } from '../components/EditorBits'
import { PageTitle } from '../components/PageTitle'
import { useBook } from '../hooks/useBook'
import { useDocEditor } from '../hooks/useDocEditor'
import { navigate } from '../hooks/useHashRoute'
import { useShortcuts } from '../hooks/useShortcuts'
import { notify, useDocs } from '../hooks/useStore'
import { useToast } from '../hooks/useToast'
import { track } from '../lib/analytics'
import { IP_OPTIONS, REWARD_TYPES, SUBCONTRACT_OPTIONS, buildClauses, checkContract, closingText, emptyContract, normalizeContract, type ContractInput } from '../lib/contract'
import { deleteDocs, duplicateDoc } from '../lib/docs'
import { PAYMENT_TERMS } from '../lib/paymentTerms'
import type { DocRecord } from '../lib/store'
import { todayIso } from '../lib/dates'
import { formatDateJa } from '../lib/text'

export function ContractEditor({ record }: { record: DocRecord | null }) {
  useDocs()
  const { profile, parties } = useBook()
  const toast = useToast()
  const ed = useDocEditor<ContractInput>('contract', record, () =>
    record ? normalizeContract(record.data) : { ...emptyContract(), contractorName: profile.name, contractorAddress: profile.address, contractDate: todayIso() },
  )
  const c = ed.data
  const issues = checkContract(c)
  const set = <K extends keyof ContractInput>(k: K, v: ContractInput[K]) => ed.update({ [k]: v } as Partial<ContractInput>, String(k))
  const f = (name: keyof ContractInput) => ({ name, issues })
  const status = ed.rec?.status ?? 'draft'
  useShortcuts({ 'mod+z': ed.undo, 'mod+shift+z': ed.redo, 'mod+y': ed.redo, 'mod+s': () => { ed.save(); toast.show('保存しました。') } })
  const text = (k: keyof ContractInput, label: string, opt: { rows?: number; placeholder?: string; required?: boolean; hint?: string } = {}) => (
    <Field {...f(k)} label={label} required={opt.required} hint={opt.hint}>
      {opt.rows ? (
        <textarea id={k} rows={opt.rows} value={String(c[k])} placeholder={opt.placeholder} onChange={(e) => set(k, e.target.value as never)} />
      ) : (
        <input id={k} value={String(c[k])} placeholder={opt.placeholder} onChange={(e) => set(k, e.target.value as never)} />
      )}
    </Field>
  )
  const check = (k: keyof ContractInput, label: string) => (
    <label className="check">
      <input type="checkbox" checked={Boolean(c[k])} onChange={(e) => set(k, e.target.checked as never)} /> {label}
    </label>
  )
  return (
    <div className="page editor">
      <div className="editor__head no-print">
        <PageTitle>業務委託契約書（ひな形）</PageTitle>
        <div className="editor__toolbar" role="toolbar" aria-label="書類の操作">
          <StatusSelect kind="contract" value={status} onChange={(s) => ed.patchRecord({ status: s })} />
          <button type="button" className="btn btn--ghost btn--small" onClick={ed.undo} disabled={!ed.canUndo}>
            ↶ 元に戻す
          </button>
          <button type="button" className="btn btn--ghost btn--small" onClick={ed.redo} disabled={!ed.canRedo}>
            ↷ やり直す
          </button>
          <button
            type="button"
            className="btn btn--ghost btn--small"
            onClick={() => {
              const cur = ed.ensureSaved()
              const r = cur && duplicateDoc(cur.id)
              if (r && r.ok) {
                notify()
                navigate(`doc/${r.record.id}`)
              }
            }}
          >
            複製
          </button>
          <button
            type="button"
            className="btn btn--ghost btn--small"
            onClick={() => {
              if (ed.rec && !confirm('この契約書を削除しますか？')) return
              if (ed.rec) deleteDocs([ed.rec.id])
              notify()
              navigate('list')
            }}
          >
            削除
          </button>
          <SavedIndicator savedAt={ed.savedAt} error={ed.error} persisted={!!ed.rec} />
        </div>
      </div>
      <p className="lead no-print">
        一般的な条項を選んで組み立てる<strong>ひな形</strong>です。取引の内容に合うか、必要に応じて専門家に確認してください。フリーランスへの委託では、取引条件の明示（<a href="#/terms">取引条件明示書</a>）も必要です。
      </p>
      {toast.node}
      <div className="two-col">
        <form className="card form no-print" onSubmit={(e) => e.preventDefault()} noValidate aria-label="契約書の入力">
          <Section title="当事者">
            <datalist id="dl-parties-c">
              {parties.map((p) => (
                <option key={p.id} value={p.name} />
              ))}
            </datalist>
            <Field {...f('clientName')} label="委託者（甲）の名称" required>
              <input
                id="clientName"
                list="dl-parties-c"
                value={c.clientName}
                onChange={(e) => {
                  const p = parties.find((x) => x.name === e.target.value)
                  ed.update((d) => ({ ...d, clientName: e.target.value, clientAddress: p ? p.address : d.clientAddress }), 'clientName')
                }}
              />
            </Field>
            {text('clientAddress', '委託者（甲）の住所', { rows: 2 })}
            {text('contractorName', '受託者（乙）の名称', { required: true })}
            {text('contractorAddress', '受託者（乙）の住所', { rows: 2 })}
            <Field {...f('contractDate')} label="契約日">
              <input id="contractDate" type="date" value={c.contractDate} onChange={(e) => set('contractDate', e.target.value)} />
            </Field>
          </Section>
          <Section title="業務と報酬">
            {text('workDescription', '業務の内容', { rows: 3, required: true, placeholder: 'Webサイトのデザイン及びコーディング' })}
            {text('deliverables', '成果物（任意）', { rows: 2, placeholder: 'デザインデータ（PDF）、HTML・CSS一式' })}
            <div className="grid-3">
              <div className="field">
                <label htmlFor="rewardType">報酬の決め方</label>
                <select id="rewardType" value={c.rewardType} onChange={(e) => set('rewardType', e.target.value as ContractInput['rewardType'])}>
                  {Object.entries(REWARD_TYPES).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              <Field {...f('rewardAmount')} label="金額（円）" required>
                <input id="rewardAmount" inputMode="numeric" value={c.rewardAmount} onChange={(e) => set('rewardAmount', e.target.value)} />
              </Field>
              <div className="field">
                <label htmlFor="rewardTax">消費税</label>
                <select id="rewardTax" value={c.rewardTax} onChange={(e) => set('rewardTax', e.target.value as ContractInput['rewardTax'])}>
                  <option value="excluded">別</option>
                  <option value="included">込み</option>
                </select>
              </div>
            </div>
            <div className="grid-2">
              <div className="field">
                <label htmlFor="c-paymentTerms">支払条件</label>
                <select id="c-paymentTerms" value={c.paymentTerms} onChange={(e) => set('paymentTerms', e.target.value)}>
                  <option value="">下の欄に手で書く</option>
                  {PAYMENT_TERMS.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="expenses">経費</label>
                <select id="expenses" value={c.expenses} onChange={(e) => set('expenses', e.target.value as ContractInput['expenses'])}>
                  <option value="client">承認したものは委託者の負担</option>
                  <option value="contractor">報酬に含む（受託者の負担）</option>
                </select>
              </div>
            </div>
            {text('paymentTermsText', '支払条件（手書き・任意）', { placeholder: '検収月の翌月末日までに支払う' })}
          </Section>
          <Section title="期間と条項">
            <div className="grid-2">
              <Field {...f('periodStart')} label="契約期間の開始">
                <input id="periodStart" type="date" value={c.periodStart} onChange={(e) => set('periodStart', e.target.value)} />
              </Field>
              <Field {...f('periodEnd')} label="契約期間の終了">
                <input id="periodEnd" type="date" value={c.periodEnd} onChange={(e) => set('periodEnd', e.target.value)} />
              </Field>
            </div>
            {check('autoRenew', '期間満了時に自動更新する')}
            <div className="field">
              <label htmlFor="ip">成果物の権利（著作権など）</label>
              <select id="ip" value={c.ip} onChange={(e) => set('ip', e.target.value as ContractInput['ip'])}>
                {Object.entries(IP_OPTIONS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            {c.ip !== 'retain' && check('moralRights', '著作者人格権を行使しない')}
            <div className="field">
              <label htmlFor="subcontract">再委託</label>
              <select id="subcontract" value={c.subcontract} onChange={(e) => set('subcontract', e.target.value as ContractInput['subcontract'])}>
                {Object.entries(SUBCONTRACT_OPTIONS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            {check('confidentiality', '秘密保持の条項')}
            {check('liabilityCap', '損害賠償の上限（報酬総額まで）')}
            {check('antiSocial', '反社会的勢力の排除')}
            {text('court', '合意管轄裁判所', { placeholder: '東京地方裁判所' })}
            {text('extraClauses', '特約（任意。空行で項を分けます）', { rows: 3 })}
            <div className="field">
              <label htmlFor="copies">締結の方法</label>
              <select id="copies" value={c.copies} onChange={(e) => set('copies', e.target.value as ContractInput['copies'])}>
                <option value="electronic">電子契約（PDFに電子署名など）</option>
                <option value="paper2">紙で2通作成し記名押印</option>
              </select>
            </div>
            {profile.seal && check('showSeal', '受託者の欄に印影を表示')}
          </Section>
        </form>
        <div className="preview">
          <IssueList issues={issues} okText="必要な項目は入力されています。" />
          <div className="print-bar no-print">
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => {
                ed.save()
                track('print_click')
                window.print()
              }}
            >
              印刷・PDFで保存
            </button>
          </div>
          <PrintPreview marginMm={15} label="契約書の印刷プレビュー">
            <ContractSheet c={c} seal={c.showSeal ? profile.seal : undefined} />
          </PrintPreview>
        </div>
      </div>
    </div>
  )
}

const KANJI = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十']
const kanjiNum = (n: number) => (n <= 10 ? KANJI[n] : n < 20 ? `十${KANJI[n - 10]}` : `${KANJI[Math.floor(n / 10)]}十${KANJI[n % 10]}`)

export function ContractSheet({ c, seal }: { c: ContractInput; seal?: string }) {
  const clauses = buildClauses(c)
  return (
    <article className="print-sheet sheet sheet--contract" aria-label="業務委託契約書のプレビュー">
      <h2 className="sheet__title sheet__title--center">業務委託契約書</h2>
      <p className="sheet__parties">
        {c.clientName || '【委託者】'}（以下「甲」という。）と{c.contractorName || '【受託者】'}（以下「乙」という。）は、次のとおり業務委託契約を締結する。
      </p>
      {clauses.map((k, i) => (
        <section key={i} className="clause">
          <h3>
            第{kanjiNum(i + 1)}条（{k.title}）
          </h3>
          {k.body.map((b, j) => (
            <p key={j} className="pre">
              {k.body.length > 1 ? `${j + 1}　` : ''}
              {b}
            </p>
          ))}
        </section>
      ))}
      <p className="clause-closing">{closingText(c)}</p>
      <p className="sheet__date">{c.contractDate ? formatDateJa(c.contractDate) : '　　年　　月　　日'}</p>
      <div className="signatures">
        <div>
          <p className="sig__role">甲（委託者）</p>
          <p className="pre">{c.clientAddress || '住所'}</p>
          <p className="sig__name">{c.clientName || '名称'}</p>
          <span className="sig__seal">印</span>
        </div>
        <div>
          <p className="sig__role">乙（受託者）</p>
          <p className="pre">{c.contractorAddress || '住所'}</p>
          <p className="sig__name">{c.contractorName || '名称'}</p>
          {seal ? <img src={seal} alt="" className="sheet__seal" /> : <span className="sig__seal">印</span>}
        </div>
      </div>
      <p className="sheet__footnote">本書は作成支援ツールのひな形から作成。内容の適法性を保証するものではありません。</p>
    </article>
  )
}
