import { z } from 'zod'
import { termsSchema, type TermsInput } from './freelanceTerms'
import { isSafeImageDataUrl } from './image'
import { invoiceSchema, type InvoiceInput } from './invoice'
import { DRAFT_PREFIX, getLocalStorage } from './storage'

/**
 * 台帳・履歴の保存。localStorage はこのファイル（と storage.ts）だけが触る。
 * 読み込み時に zod で検証し、壊れていたら空として扱い、元の文字列は broken キーに退避する（黙って消さない）。
 */

export const STORE_PREFIX = 'freelance-docs:v1:'
export const KEYS = {
  profile: STORE_PREFIX + 'profile',
  parties: STORE_PREFIX + 'parties',
  items: STORE_PREFIX + 'items',
  history: STORE_PREFIX + 'history',
} as const
export const brokenKey = (key: string) => `${STORE_PREFIX}broken:${key}`

export const PARTY_LIMIT = 200
export const ITEM_LIMIT = 200
export const HISTORY_LIMIT = 100
export const SAVE_FAILED_MESSAGE = '保存できませんでした。画像を小さくするか、履歴を減らしてください。'

const imageField = z.string().refine(isSafeImageDataUrl, { message: '画像の形式が正しくありません' }).optional()

export const profileSchema = z.object({
  name: z.string(),
  registrationNumber: z.string(),
  address: z.string(),
  bankInfo: z.string(),
  logo: imageField,
  seal: imageField,
})
export const partySchema = z.object({ id: z.string(), name: z.string(), address: z.string(), memo: z.string() })
export const itemPresetSchema = z.object({
  id: z.string(),
  description: z.string(),
  unitPrice: z.string(),
  rate: z.enum(['standard', 'reduced']),
})
export const SENT_VIA = { email: 'メール', chat: 'チャット・SNS', paper: '書面', other: 'その他' } as const
export const historyEntrySchema = z.object({
  id: z.string(),
  kind: z.enum(['terms', 'invoice']),
  counterpart: z.string(),
  docDate: z.string(),
  total: z.number().optional(),
  sentVia: z.enum(['email', 'chat', 'paper', 'other']),
  sentAt: z.string(),
  memo: z.string(),
  // 写しは旧版のデータでも読めるよう緩く検証し、使うときに既定値で補う
  snapshot: z.record(z.string(), z.unknown()),
  createdAt: z.string(),
})

export type Profile = z.infer<typeof profileSchema>
export type Party = z.infer<typeof partySchema>
export type ItemPreset = z.infer<typeof itemPresetSchema>
export type HistoryEntry = z.infer<typeof historyEntrySchema>

export const hasProfile = (p: Profile) => !!(p.name || p.registrationNumber || p.address || p.bankInfo)

export const emptyProfile = (): Profile => ({ name: '', registrationNumber: '', address: '', bankInfo: '' })

export function newId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  } catch {
    /* fallthrough */
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

function load<T>(key: string, schema: z.ZodType<T>, empty: () => T): T {
  const ls = getLocalStorage()
  let raw: string | null = null
  try {
    raw = ls?.getItem(key) ?? null
  } catch {
    return empty()
  }
  if (raw === null) return empty()
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    stash(key, raw)
    return empty()
  }
  const r = schema.safeParse(parsed)
  if (!r.success) {
    stash(key, raw)
    return empty()
  }
  return r.data
}

function stash(key: string, raw: string) {
  try {
    getLocalStorage()?.setItem(brokenKey(key), raw)
  } catch {
    /* 退避もできなければ諦める */
  }
}

function save(key: string, value: unknown): boolean {
  try {
    const ls = getLocalStorage()
    if (!ls) return false
    ls.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

export const loadProfile = () => load(KEYS.profile, profileSchema, emptyProfile)
export const saveProfile = (p: Profile) => save(KEYS.profile, p)
export const loadParties = () => load(KEYS.parties, z.array(partySchema), () => [])
export const saveParties = (list: Party[]) => (list.length > PARTY_LIMIT ? false : save(KEYS.parties, list))
export const loadItems = () => load(KEYS.items, z.array(itemPresetSchema), () => [])
export const saveItems = (list: ItemPreset[]) => (list.length > ITEM_LIMIT ? false : save(KEYS.items, list))
export const loadHistory = () => load(KEYS.history, z.array(historyEntrySchema), () => [])
export const saveHistory = (list: HistoryEntry[]) => save(KEYS.history, list)

/** 同名の取引先があれば上書き、なければ追加する。上限を超えるときは 'limit' */
export function upsertParty(p: Omit<Party, 'id'> & { id?: string }): 'added' | 'updated' | 'limit' | 'failed' {
  const list = loadParties()
  const i = list.findIndex((x) => (p.id ? x.id === p.id : x.name === p.name))
  if (i >= 0) {
    list[i] = { ...list[i], ...p, id: list[i].id }
    return saveParties(list) ? 'updated' : 'failed'
  }
  if (list.length >= PARTY_LIMIT) return 'limit'
  list.push({ ...p, id: newId() })
  return saveParties(list) ? 'added' : 'failed'
}

/** 履歴を先頭に追加する。上限を超えたら最も古いものから消す */
export function addHistory(e: Omit<HistoryEntry, 'id' | 'createdAt'> & Partial<Pick<HistoryEntry, 'id' | 'createdAt'>>): boolean {
  const entry: HistoryEntry = { ...e, id: e.id ?? newId(), createdAt: e.createdAt ?? new Date().toISOString() }
  const list = [entry, ...loadHistory()]
  list.sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0))
  return saveHistory(list.slice(0, HISTORY_LIMIT))
}

export function snapshotAsTerms(e: HistoryEntry): TermsInput {
  const r = termsSchema.partial().safeParse(e.snapshot)
  return r.success ? (r.data as TermsInput) : (e.snapshot as TermsInput)
}
export function snapshotAsInvoice(e: HistoryEntry): InvoiceInput {
  const r = invoiceSchema.partial().safeParse(e.snapshot)
  return r.success ? (r.data as InvoiceInput) : (e.snapshot as InvoiceInput)
}

/* ------------------------------------------------------------------ */
/* バックアップ                                                         */
/* ------------------------------------------------------------------ */

export const BACKUP_APP = 'freelance-docs'
export const backupSchema = z.object({
  app: z.literal(BACKUP_APP),
  version: z.literal(1),
  exportedAt: z.string(),
  profile: profileSchema,
  parties: z.array(partySchema).max(PARTY_LIMIT),
  items: z.array(itemPresetSchema).max(ITEM_LIMIT),
  history: z.array(historyEntrySchema).max(HISTORY_LIMIT),
  drafts: z.object({
    terms: z.record(z.string(), z.unknown()).optional(),
    invoice: z.record(z.string(), z.unknown()).optional(),
  }),
})
export type Backup = z.infer<typeof backupSchema>

function readDraft(key: string): Record<string, unknown> | undefined {
  try {
    const raw = getLocalStorage()?.getItem(DRAFT_PREFIX + key)
    const v = raw ? JSON.parse(raw) : undefined
    return v && typeof v === 'object' && !Array.isArray(v) ? v : undefined
  } catch {
    return undefined
  }
}

export function exportBackup(now = new Date()): Backup {
  return {
    app: BACKUP_APP,
    version: 1,
    exportedAt: now.toISOString(),
    profile: loadProfile(),
    parties: loadParties(),
    items: loadItems(),
    history: loadHistory(),
    drafts: { terms: readDraft('terms'), invoice: readDraft('invoice') },
  }
}

/** バックアップを読み込む。形式が違えば何も変えずにエラーを返す */
export function importBackup(text: string): { ok: true } | { ok: false; error: string } {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return { ok: false, error: 'JSONとして読み込めませんでした。このツールで書き出したファイルか確認してください。' }
  }
  const r = backupSchema.safeParse(parsed)
  if (!r.success) {
    return { ok: false, error: 'バックアップの形式が正しくありません。このツールで書き出したファイルか確認してください。' }
  }
  const b = r.data
  const ls = getLocalStorage()
  if (!ls) return { ok: false, error: SAVE_FAILED_MESSAGE }
  // 失敗したときに元へ戻せるよう、先に現在の値を控える
  const keys = [KEYS.profile, KEYS.parties, KEYS.items, KEYS.history, DRAFT_PREFIX + 'terms', DRAFT_PREFIX + 'invoice']
  const before = keys.map((k) => [k, ls.getItem(k)] as const)
  try {
    ls.setItem(KEYS.profile, JSON.stringify(b.profile))
    ls.setItem(KEYS.parties, JSON.stringify(b.parties))
    ls.setItem(KEYS.items, JSON.stringify(b.items))
    ls.setItem(KEYS.history, JSON.stringify(b.history))
    for (const k of ['terms', 'invoice'] as const) {
      const d = b.drafts[k]
      if (d) ls.setItem(DRAFT_PREFIX + k, JSON.stringify(d))
      else ls.removeItem(DRAFT_PREFIX + k)
    }
    return { ok: true }
  } catch {
    for (const [k, v] of before) {
      try {
        if (v === null) ls.removeItem(k)
        else ls.setItem(k, v)
      } catch {
        /* noop */
      }
    }
    return { ok: false, error: SAVE_FAILED_MESSAGE }
  }
}

/** このツールが保存したデータをすべて消す */
export function clearAll(): void {
  const ls = getLocalStorage()
  if (!ls) return
  const del: string[] = []
  for (let i = 0; i < ls.length; i++) {
    const k = ls.key(i)
    if (k && k.startsWith('freelance-docs:')) del.push(k)
  }
  for (const k of del) ls.removeItem(k)
}

/** プライバシーポリシーに載せる保存項目の一覧 */
export const STORED_KEYS_DESCRIPTION: [string, string][] = [
  [DRAFT_PREFIX + 'terms', '取引条件明示書の下書き'],
  [DRAFT_PREFIX + 'invoice', '請求書の下書き'],
  [KEYS.profile, '自分の情報（名称・登録番号・住所・振込先・ロゴ・印影）'],
  [KEYS.parties, '取引先の一覧'],
  [KEYS.items, '品目の一覧'],
  [KEYS.history, '発行・送付の記録'],
  ['freelance-docs:prereg-clicks', '事前登録ボタンを押した回数（この端末内のみ）'],
]
