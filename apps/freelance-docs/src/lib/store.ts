import { z } from 'zod'
import { termsSchema, type TermsInput } from './freelanceTerms'
import { isSafeImageDataUrl } from './image'
import { invoiceSchema, type InvoiceInput } from './invoice'
import { DOC_KINDS, STATUSES } from './docKinds'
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
  docs: STORE_PREFIX + 'docs',
  settings: STORE_PREFIX + 'settings',
  schema: STORE_PREFIX + 'schema',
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
export const partySchema = z.object({
  id: z.string(),
  name: z.string(),
  address: z.string(),
  memo: z.string(),
  /** 敬称（御中・様） */
  honorific: z.enum(['御中', '様', '']).default('御中'),
  /** 担当者・メールなど（任意） */
  contact: z.string().default(''),
  /** 既定の支払条件（paymentTerms.ts の id） */
  paymentTerms: z.string().default(''),
})
export const itemPresetSchema = z.object({
  id: z.string(),
  description: z.string(),
  unitPrice: z.string(),
  unit: z.string().default(''),
  rate: z.enum(['standard', 'reduced', 'exempt']),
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

export function loadJson<T>(key: string, schema: z.ZodType<T>, empty: () => T): T {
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

export function saveJson(key: string, value: unknown): boolean {
  try {
    const ls = getLocalStorage()
    if (!ls) return false
    ls.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

export const loadProfile = () => loadJson(KEYS.profile, profileSchema, emptyProfile)
export const saveProfile = (p: Profile) => saveJson(KEYS.profile, p)
export const loadParties = () => loadJson(KEYS.parties, z.array(partySchema), () => [])
export const saveParties = (list: Party[]) => (list.length > PARTY_LIMIT ? false : saveJson(KEYS.parties, list))
export const loadItems = () => loadJson(KEYS.items, z.array(itemPresetSchema), () => [])
export const saveItems = (list: ItemPreset[]) => (list.length > ITEM_LIMIT ? false : saveJson(KEYS.items, list))
export const loadHistory = () => loadJson(KEYS.history, z.array(historyEntrySchema), () => [])
export const saveHistory = (list: HistoryEntry[]) => saveJson(KEYS.history, list)

/** 同名の取引先があれば上書き、なければ追加する。上限を超えるときは 'limit' */
export function upsertParty(p: Omit<Party, 'id' | 'honorific' | 'contact' | 'paymentTerms'> & Partial<Pick<Party, 'id' | 'honorific' | 'contact' | 'paymentTerms'>>): 'added' | 'updated' | 'limit' | 'failed' {
  const list = loadParties()
  const i = list.findIndex((x) => (p.id ? x.id === p.id : x.name === p.name))
  if (i >= 0) {
    list[i] = { ...list[i], ...p, id: list[i].id }
    return saveParties(list) ? 'updated' : 'failed'
  }
  if (list.length >= PARTY_LIMIT) return 'limit'
  list.push({ honorific: '御中', contact: '', paymentTerms: '', ...p, id: newId() })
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
/* 書類（見積書・請求書など）と設定                                       */
/* ------------------------------------------------------------------ */

export const DOC_LIMIT = 1000
export const docRecordSchema = z.object({
  id: z.string(),
  kind: z.enum(DOC_KINDS),
  status: z.enum(STATUSES),
  /** 書類の中身（種類ごとの入力。読み出すときに既定値で補う） */
  data: z.record(z.string(), z.unknown()),
  /** 一覧用の要約（保存のたびに data から計算し直す） */
  number: z.string().default(''),
  counterpart: z.string().default(''),
  subject: z.string().default(''),
  issueDate: z.string().default(''),
  dueDate: z.string().default(''),
  total: z.number().default(0),
  paidAt: z.string().optional(),
  /** 変換元・複製元の書類 */
  sourceId: z.string().optional(),
  /** サンプルデータ（まとめて消せる） */
  sample: z.boolean().optional(),
  sentVia: z.enum(['email', 'chat', 'paper', 'other']).optional(),
  sentAt: z.string().optional(),
  memo: z.string().default(''),
  createdAt: z.string(),
  updatedAt: z.string(),
})
export type DocRecord = z.infer<typeof docRecordSchema>

export const loadDocs = () => loadJson(KEYS.docs, z.array(docRecordSchema), () => [])
export const saveDocs = (list: DocRecord[]) => (list.length > DOC_LIMIT ? false : saveJson(KEYS.docs, list))

export const settingsSchema = z.object({
  theme: z.enum(['system', 'light', 'dark']).default('system'),
  /** 種類ごとの採番パターン（numbering.ts） */
  numbering: z.record(z.string(), z.string()).default({}),
  autoNumber: z.boolean().default(true),
  template: z.enum(['standard', 'simple', 'modern', 'classic']).default('standard'),
  color: z.enum(['navy', 'teal', 'green', 'wine', 'orange', 'gray']).default('navy'),
  rounding: z.enum(['floor', 'round', 'ceil']).default('floor'),
  paymentTerms: z.string().default('end-1-end'),
  holidayShift: z.enum(['none', 'before', 'after']).default('none'),
  quoteValidDays: z.number().int().min(0).max(365).default(30),
  guideDone: z.boolean().default(false),
})
export type Settings = z.infer<typeof settingsSchema>
export const defaultSettings = (): Settings => settingsSchema.parse({})
export const loadSettings = () => loadJson(KEYS.settings, settingsSchema, defaultSettings)
export const saveSettings = (s: Settings) => saveJson(KEYS.settings, s)

/* ------------------------------------------------------------------ */
/* バックアップ                                                         */
/* ------------------------------------------------------------------ */

export const BACKUP_APP = 'freelance-docs'
const backupBase = {
  app: z.literal(BACKUP_APP),
  exportedAt: z.string(),
  profile: profileSchema,
  parties: z.array(partySchema).max(PARTY_LIMIT),
  items: z.array(itemPresetSchema).max(ITEM_LIMIT),
  history: z.array(historyEntrySchema).max(HISTORY_LIMIT),
  drafts: z.object({
    terms: z.record(z.string(), z.unknown()).optional(),
    invoice: z.record(z.string(), z.unknown()).optional(),
  }),
}
export const backupSchemaV1 = z.object({ ...backupBase, version: z.literal(1) })
export const backupSchemaV2 = z.object({
  ...backupBase,
  version: z.literal(2),
  docs: z.array(docRecordSchema).max(DOC_LIMIT),
  settings: settingsSchema,
})
export const backupSchema = z.union([backupSchemaV2, backupSchemaV1])
export type Backup = z.infer<typeof backupSchemaV2>
export type BackupV1 = z.infer<typeof backupSchemaV1>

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
    version: 2,
    exportedAt: now.toISOString(),
    profile: loadProfile(),
    parties: loadParties(),
    items: loadItems(),
    history: loadHistory(),
    drafts: { terms: readDraft('terms'), invoice: readDraft('invoice') },
    docs: loadDocs(),
    settings: loadSettings(),
  }
}

/** v1 のバックアップ（書類一覧がない）から書類一覧を作る関数。migrate.ts から差し込む（循環参照を避けるため） */
let v1ToDocs: (b: BackupV1) => DocRecord[] = () => []
export function setV1BackupConverter(fn: (b: BackupV1) => DocRecord[]) {
  v1ToDocs = fn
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
  const keys = [KEYS.profile, KEYS.parties, KEYS.items, KEYS.history, KEYS.docs, KEYS.settings, KEYS.schema, DRAFT_PREFIX + 'terms', DRAFT_PREFIX + 'invoice']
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
    if (b.version === 2) {
      ls.setItem(KEYS.docs, JSON.stringify(b.docs))
      ls.setItem(KEYS.settings, JSON.stringify(b.settings))
    } else {
      ls.setItem(KEYS.docs, JSON.stringify(v1ToDocs(b)))
    }
    ls.setItem(KEYS.schema, JSON.stringify(SCHEMA_VERSION))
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

/** 保存形式の版。1: 台帳・履歴・下書き、2: 書類一覧と設定を追加 */
export const SCHEMA_VERSION = 2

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
  [KEYS.history, '発行・送付の記録（旧版。書類一覧に移しました）'],
  [KEYS.docs, '作成した書類（見積書・請求書・領収書・契約書など）と入金の状態'],
  [KEYS.settings, '設定（採番・既定のテンプレート・表示テーマなど）'],
  [KEYS.schema, '保存形式の版'],
  ['freelance-docs:prereg-clicks', '事前登録ボタンを押した回数（この端末内のみ）'],
]
