import { useRef, useState } from 'react'
import { Notice } from '../components/Notice'
import { useBook } from '../hooks/useBook'
import { downloadText } from '../lib/download'
import { readImageAsDataUrl } from '../lib/image'
import { checkRegistrationNumber } from '../lib/registrationNumber'
import {
  ITEM_LIMIT,
  PARTY_LIMIT,
  SAVE_FAILED_MESSAGE,
  clearAll,
  exportBackup,
  importBackup,
  newId,
  saveItems,
  saveParties,
  saveProfile,
  type ItemPreset,
  type Party,
  type Profile,
} from '../lib/store'
import { ITEM_RATES, ITEM_RATE_LABEL } from '../lib/invoice'
import { PAYMENT_TERMS, findTerm } from '../lib/paymentTerms'
import { PageTitle } from '../components/PageTitle'

type Msg = { kind: 'ok' | 'error' | 'info'; text: string } | null

export function BookPage() {
  const { profile, parties, items, reload } = useBook()
  const [msg, setMsg] = useState<Msg>(null)
  const [ver] = useState(0)
  const report = (ok: boolean, okText: string) => {
    setMsg(ok ? { kind: 'ok', text: okText } : { kind: 'error', text: SAVE_FAILED_MESSAGE })
    reload()
  }

  return (
    <div className="page page--narrow">
      <PageTitle>取引先・品目・自分の情報</PageTitle>
      <p className="lead">ここに登録した取引先と品目は、書類の入力欄で候補として出ます（名前を入れ始めると選べます）。保存先はこの端末のブラウザの中だけです。</p>
      {msg && (
        <Notice kind={msg.kind} onClose={() => setMsg(null)}>
          {msg.text}
        </Notice>
      )}
      <p className="small">
        バックアップの書き出し・読み込みは<a href="#/settings">設定</a>にあります。
      </p>
      <ProfileCard key={ver} profile={profile} onSave={(p, t) => report(saveProfile(p), t)} onError={(t) => setMsg({ kind: 'error', text: t })} />
      <PartiesCard parties={parties} onSave={(l, t) => report(saveParties(l), t)} />
      <ItemsCard items={items} onSave={(l, t) => report(saveItems(l), t)} />
    </div>
  )
}

export function BackupCard({ onDone }: { onDone: (m: Msg) => void }) {
  const fileRef = useRef<HTMLInputElement>(null)
  const exportNow = () => {
    const b = exportBackup()
    downloadText(`freelance-docs-backup-${b.exportedAt.slice(0, 10)}.json`, JSON.stringify(b, null, 2), 'application/json')
    onDone({ kind: 'ok', text: 'バックアップを書き出しました。' })
  }
  const onFile = async (f: File | undefined) => {
    if (!f) return
    const text = await f.text()
    if (!confirm('バックアップを読み込むと、今の書類・取引先・品目・設定が置き換わります。続けますか？')) {
      if (fileRef.current) fileRef.current.value = ''
      return
    }
    const r = importBackup(text)
    onDone(r.ok ? { kind: 'ok', text: 'バックアップを読み込みました。' } : { kind: 'error', text: r.error })
    if (fileRef.current) fileRef.current.value = ''
  }
  return (
    <section className="card card--accent" aria-labelledby="backup-title">
      <h2 id="backup-title">バックアップ</h2>
      <p className="small">
        ブラウザのデータを消すと、書類・取引先・品目もすべて消えます。定期的にファイルへ書き出してください。
      </p>
      <div className="btn-row">
        <button type="button" className="btn btn--primary" onClick={exportNow}>
          バックアップを書き出す
        </button>
        <label className="btn btn--secondary file-btn">
          バックアップを読み込む
          <input ref={fileRef} type="file" accept="application/json,.json" className="visually-hidden" onChange={(e) => onFile(e.target.files?.[0])} />
        </label>
        <button
          type="button"
          className="btn btn--ghost"
          onClick={() => {
            if (confirm('このツールが端末に保存したデータ（書類・取引先・品目・設定）をすべて消します。元に戻せません。続けますか？')) {
              clearAll()
              onDone({ kind: 'info', text: 'すべてのデータを消しました。' })
            }
          }}
        >
          すべてのデータを消す
        </button>
      </div>
    </section>
  )
}

function ProfileCard({ profile, onSave, onError }: { profile: Profile; onSave: (p: Profile, text: string) => void; onError: (t: string) => void }) {
  const [p, setP] = useState<Profile>(profile)
  const reg = checkRegistrationNumber(p.registrationNumber)
  const upload = async (key: 'logo' | 'seal', f: File | undefined) => {
    if (!f) return
    try {
      const url = await readImageAsDataUrl(f)
      const next = { ...p, [key]: url }
      setP(next)
      onSave(next, key === 'logo' ? 'ロゴを保存しました。' : '印影を保存しました。')
    } catch (e) {
      onError((e as Error).message)
    }
  }
  const remove = (key: 'logo' | 'seal') => {
    const next = { ...p }
    delete next[key]
    setP(next)
    onSave(next, '画像を削除しました。')
  }
  return (
    <section className="card" aria-labelledby="profile-title">
      <h2 id="profile-title">自分の情報</h2>
      <form onSubmit={(e) => { e.preventDefault(); onSave(p, '自分の情報を保存しました。') }}>
        <div className="field">
          <label htmlFor="pf-name">氏名または名称</label>
          <input id="pf-name" value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} />
        </div>
        <div className="field">
          <label htmlFor="pf-reg">登録番号</label>
          <input id="pf-reg" value={p.registrationNumber} autoComplete="off" onChange={(e) => setP({ ...p, registrationNumber: e.target.value })} />
          {reg.status !== 'empty' && <p className={`msg msg--${reg.ok ? 'ok' : reg.status === 'bad-format' ? 'error' : 'warning'}`}>{reg.message}</p>}
        </div>
        <div className="field">
          <label htmlFor="pf-addr">住所・連絡先</label>
          <textarea id="pf-addr" rows={2} value={p.address} onChange={(e) => setP({ ...p, address: e.target.value })} />
        </div>
        <div className="field">
          <label htmlFor="pf-bank">振込先</label>
          <textarea id="pf-bank" rows={2} value={p.bankInfo} onChange={(e) => setP({ ...p, bankInfo: e.target.value })} />
        </div>
        <button type="submit" className="btn btn--primary">
          自分の情報を保存
        </button>
      </form>
      <div className="grid-2 images">
        {(['logo', 'seal'] as const).map((k) => (
          <div key={k} className="image-slot">
            <p className="image-slot__label">{k === 'logo' ? 'ロゴ' : '印影'}</p>
            {p[k] ? <img src={p[k]} alt={k === 'logo' ? '登録したロゴ' : '登録した印影'} className="image-slot__img" /> : <p className="muted small">未登録</p>}
            <div className="btn-row">
              <label className="btn btn--secondary btn--small file-btn">
                画像を選ぶ
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="visually-hidden"
                  aria-label={k === 'logo' ? 'ロゴ画像を選ぶ' : '印影画像を選ぶ'}
                  data-testid={`upload-${k}`}
                  onChange={(e) => {
                    upload(k, e.target.files?.[0])
                    e.target.value = ''
                  }}
                />
              </label>
              {p[k] && (
                <button type="button" className="btn btn--ghost btn--small" onClick={() => remove(k)}>
                  削除
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
      <p className="hint">画像は PNG・JPEG・WebP で 300KB 以下。印影は見た目のためのもので、法的な効力を保証するものではありません。</p>
    </section>
  )
}

function PartiesCard({ parties, onSave }: { parties: Party[]; onSave: (l: Party[], text: string) => void }) {
  const blankParty: Party = { id: '', name: '', address: '', memo: '', honorific: '御中', contact: '', paymentTerms: '' }
  const [draft, setDraft] = useState<Party>(blankParty)
  const full = parties.length >= PARTY_LIMIT
  const submit = () => {
    const name = draft.name.trim()
    if (!name) return
    if (draft.id) {
      onSave(parties.map((x) => (x.id === draft.id ? { ...draft, name } : x)), `「${name}」を更新しました。`)
    } else {
      if (full) return
      onSave([...parties, { ...draft, name, id: newId() }], `「${name}」を追加しました。`)
    }
    setDraft(blankParty)
  }
  return (
    <section className="card" aria-labelledby="parties-title">
      <h2 id="parties-title">
        取引先 <span className="muted small">{parties.length} / {PARTY_LIMIT}件</span>
      </h2>
      <form className="inline-form" onSubmit={(e) => { e.preventDefault(); submit() }}>
        <div className="field">
          <label htmlFor="party-name">名称</label>
          <input id="party-name" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
        </div>
        <div className="field">
          <label htmlFor="party-addr">住所（任意）</label>
          <input id="party-addr" value={draft.address} onChange={(e) => setDraft({ ...draft, address: e.target.value })} />
        </div>
        <div className="grid-2">
          <div className="field">
            <label htmlFor="party-honor">敬称</label>
            <select id="party-honor" value={draft.honorific} onChange={(e) => setDraft({ ...draft, honorific: e.target.value as Party['honorific'] })}>
              <option value="御中">御中（会社・部署）</option>
              <option value="様">様（個人・担当者）</option>
              <option value="">なし</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="party-terms">支払条件（請求書の期日に使う）</label>
            <select id="party-terms" value={draft.paymentTerms} onChange={(e) => setDraft({ ...draft, paymentTerms: e.target.value })}>
              <option value="">指定しない</option>
              {PAYMENT_TERMS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="field">
          <label htmlFor="party-contact">担当者・連絡先（任意）</label>
          <input id="party-contact" value={draft.contact} onChange={(e) => setDraft({ ...draft, contact: e.target.value })} />
        </div>
        <div className="field">
          <label htmlFor="party-memo">メモ（任意）</label>
          <input id="party-memo" value={draft.memo} onChange={(e) => setDraft({ ...draft, memo: e.target.value })} />
        </div>
        <div className="btn-row">
          <button type="submit" className="btn btn--primary" disabled={!draft.name.trim() || (!draft.id && full)}>
            {draft.id ? '取引先を更新' : '取引先を追加'}
          </button>
          {draft.id && (
            <button type="button" className="btn btn--ghost" onClick={() => setDraft(blankParty)}>
              編集をやめる
            </button>
          )}
        </div>
        {full && !draft.id && <p className="msg msg--error">取引先は{PARTY_LIMIT}件までです。不要なものを削除してください。</p>}
      </form>
      {parties.length === 0 ? (
        <p className="muted small">まだ登録がありません。</p>
      ) : (
        <ul className="book-list" aria-label="取引先の一覧">
          {parties.map((x) => (
            <li key={x.id}>
              <div>
                <strong>{x.name}</strong>
                {x.honorific && <span className="small"> {x.honorific}</span>}
                {x.address && <span className="muted small"> {x.address}</span>}
                {x.paymentTerms && <div className="small">{findTerm(x.paymentTerms)?.label}</div>}
                {x.contact && <div className="muted small">{x.contact}</div>}
                {x.memo && <div className="muted small">{x.memo}</div>}
              </div>
              <div className="btn-row">
                <button type="button" className="btn btn--ghost btn--small" onClick={() => setDraft(x)} aria-label={`${x.name}を編集`}>
                  編集
                </button>
                <button
                  type="button"
                  className="btn btn--ghost btn--small"
                  aria-label={`${x.name}を削除`}
                  onClick={() => confirm(`「${x.name}」を削除しますか？`) && onSave(parties.filter((y) => y.id !== x.id), `「${x.name}」を削除しました。`)}
                >
                  削除
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function ItemsCard({ items, onSave }: { items: ItemPreset[]; onSave: (l: ItemPreset[], text: string) => void }) {
  const empty: ItemPreset = { id: '', description: '', unitPrice: '', unit: '', rate: 'standard' }
  const [draft, setDraft] = useState<ItemPreset>(empty)
  const full = items.length >= ITEM_LIMIT
  const priceOk = /^\d*$/.test(draft.unitPrice.replace(/,/g, ''))
  const submit = () => {
    const description = draft.description.trim()
    if (!description || !priceOk) return
    const next = { ...draft, description, unitPrice: draft.unitPrice.replace(/,/g, '') }
    if (draft.id) onSave(items.map((x) => (x.id === draft.id ? next : x)), `「${description}」を更新しました。`)
    else {
      if (full) return
      onSave([...items, { ...next, id: newId() }], `「${description}」を追加しました。`)
    }
    setDraft(empty)
  }
  return (
    <section className="card" aria-labelledby="items-title">
      <h2 id="items-title">
        品目 <span className="muted small">{items.length} / {ITEM_LIMIT}件</span>
      </h2>
      <form className="inline-form" onSubmit={(e) => { e.preventDefault(); submit() }}>
        <div className="field">
          <label htmlFor="item-desc">内容</label>
          <input id="item-desc" value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
        </div>
        <div className="grid-3">
          <div className="field">
            <label htmlFor="item-price">単価（円）</label>
            <input id="item-price" inputMode="numeric" value={draft.unitPrice} onChange={(e) => setDraft({ ...draft, unitPrice: e.target.value })} />
            {!priceOk && <p className="msg msg--error">単価は半角数字で入力してください。</p>}
          </div>
          <div className="field">
            <label htmlFor="item-unit">単位</label>
            <input id="item-unit" value={draft.unit} onChange={(e) => setDraft({ ...draft, unit: e.target.value })} placeholder="式" />
          </div>
          <div className="field">
            <label htmlFor="item-rate">税率</label>
            <select id="item-rate" value={draft.rate} onChange={(e) => setDraft({ ...draft, rate: e.target.value as ItemPreset['rate'] })}>
              {ITEM_RATES.map((r) => (
                <option key={r} value={r}>
                  {ITEM_RATE_LABEL[r]}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="btn-row">
          <button type="submit" className="btn btn--primary" disabled={!draft.description.trim() || !priceOk || (!draft.id && full)}>
            {draft.id ? '品目を更新' : '品目を追加'}
          </button>
          {draft.id && (
            <button type="button" className="btn btn--ghost" onClick={() => setDraft(empty)}>
              編集をやめる
            </button>
          )}
        </div>
        {full && !draft.id && <p className="msg msg--error">品目は{ITEM_LIMIT}件までです。不要なものを削除してください。</p>}
      </form>
      {items.length === 0 ? (
        <p className="muted small">まだ登録がありません。</p>
      ) : (
        <ul className="book-list" aria-label="品目の一覧">
          {items.map((x) => (
            <li key={x.id}>
              <div>
                <strong>{x.description}</strong>
                <span className="muted small">
                  {' '}
                  {x.unitPrice ? `${Number(x.unitPrice).toLocaleString('ja-JP')}円` : '単価なし'}
                  {x.unit && `／${x.unit}`}・{ITEM_RATE_LABEL[x.rate]}
                </span>
              </div>
              <div className="btn-row">
                <button type="button" className="btn btn--ghost btn--small" onClick={() => setDraft(x)} aria-label={`${x.description}を編集`}>
                  編集
                </button>
                <button
                  type="button"
                  className="btn btn--ghost btn--small"
                  aria-label={`${x.description}を削除`}
                  onClick={() => confirm(`「${x.description}」を削除しますか？`) && onSave(items.filter((y) => y.id !== x.id), `「${x.description}」を削除しました。`)}
                >
                  削除
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
