import type { ItemPreset, Party } from '../lib/store'
import { upsertParty } from '../lib/store'

/** 台帳の取引先を選んで入れる */
export function PartyPicker({ parties, onPick, label = '台帳から入れる' }: { parties: Party[]; onPick: (p: Party) => void; label?: string }) {
  if (parties.length === 0) return null
  return (
    <select
      className="picker"
      aria-label={label}
      value=""
      onChange={(e) => {
        const p = parties.find((x) => x.id === e.target.value)
        if (p) onPick(p)
      }}
    >
      <option value="">{label}…</option>
      {parties.map((p) => (
        <option key={p.id} value={p.id}>
          {p.name}
        </option>
      ))}
    </select>
  )
}

/** 台帳の品目を選んで明細に加える */
export function ItemPicker({ items, onPick }: { items: ItemPreset[]; onPick: (i: ItemPreset) => void }) {
  if (items.length === 0) return null
  return (
    <select
      className="picker"
      aria-label="品目から追加"
      value=""
      onChange={(e) => {
        const i = items.find((x) => x.id === e.target.value)
        if (i) onPick(i)
      }}
    >
      <option value="">品目から追加…</option>
      {items.map((i) => (
        <option key={i.id} value={i.id}>
          {i.description}
          {i.unitPrice ? `（${Number(i.unitPrice).toLocaleString('ja-JP')}円）` : ''}
        </option>
      ))}
    </select>
  )
}

/** 入力中の名称を取引先として台帳に保存する */
export function SavePartyButton({ name, parties, onSaved }: { name: string; parties: Party[]; onSaved: (msg: string, ok: boolean) => void }) {
  const n = name.trim()
  return (
    <button
      type="button"
      className="btn btn--ghost btn--small"
      disabled={!n}
      onClick={() => {
        const exists = parties.find((p) => p.name === n)
        if (exists && !confirm(`「${n}」は台帳にあります。上書きしますか？`)) return
        const r = upsertParty({ id: exists?.id, name: n, address: exists?.address ?? '', memo: exists?.memo ?? '' })
        if (r === 'limit') onSaved('取引先は200件までです。台帳で不要なものを削除してください。', false)
        else if (r === 'failed') onSaved('保存できませんでした。', false)
        else onSaved(`「${n}」を台帳に保存しました。`, true)
      }}
    >
      この宛先を台帳に保存
    </button>
  )
}
