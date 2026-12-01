/**
 * 保存形式の移行。旧版（v1）のデータは消さずに残したまま、新しい書類一覧（docs）を作る。
 *   - 履歴（発行・送付の記録）→ 発行済みの書類（請求書は「未入金」）
 *   - 請求書の下書き → 下書きの請求書
 * 何度実行しても同じ結果になる（版の番号を見て、済んでいれば何もしない）。
 */
import { normalizeBizDoc } from './bizdoc'
import { makeRecord, normalizeTerms } from './docs'
import { emptyInvoice } from './invoice'
import { DRAFT_PREFIX, getLocalStorage } from './storage'
import {
  KEYS,
  SCHEMA_VERSION,
  historyEntrySchema,
  loadDocs,
  saveDocs,
  setV1BackupConverter,
  type BackupV1,
  type DocRecord,
  type HistoryEntry,
} from './store'
import { z } from 'zod'

export function historyToDocs(history: HistoryEntry[]): DocRecord[] {
  return history.map((h) => {
    const data = h.kind === 'invoice' ? normalizeBizDoc(h.snapshot, 'invoice') : normalizeTerms(h.snapshot)
    const at = new Date(isNaN(Date.parse(h.createdAt)) ? Date.now() : Date.parse(h.createdAt))
    return {
      ...makeRecord(h.kind, data, { status: 'issued', sentVia: h.sentVia, sentAt: h.sentAt, memo: h.memo }, at),
      // 旧版の id をそのまま使い、二重に移行しない
      id: `h-${h.id}`,
    }
  })
}

/** 請求書の下書きが空でなければ、下書きの書類にする */
export function invoiceDraftToDoc(draft: unknown, now = new Date()): DocRecord | null {
  if (!draft || typeof draft !== 'object') return null
  const d = normalizeBizDoc(draft, 'invoice')
  const blank = normalizeBizDoc(emptyInvoice(), 'invoice')
  if (JSON.stringify(d) === JSON.stringify(blank)) return null
  return { ...makeRecord('invoice', d, {}, now), id: 'draft-invoice-v1' }
}

export function v1ToDocs(history: HistoryEntry[], invoiceDraft: unknown, now = new Date()): DocRecord[] {
  const out = historyToDocs(history)
  const d = invoiceDraftToDoc(invoiceDraft, now)
  if (d) out.unshift(d)
  return out
}

setV1BackupConverter((b: BackupV1) => v1ToDocs(b.history, b.drafts.invoice))

function readJson(key: string): unknown {
  try {
    const raw = getLocalStorage()?.getItem(key)
    return raw ? JSON.parse(raw) : undefined
  } catch {
    return undefined
  }
}

export type MigrationResult = { from: number; to: number; added: number }

/** 起動時に1回呼ぶ。旧版のキーは消さない */
export function runMigrations(now = new Date()): MigrationResult {
  const ls = getLocalStorage()
  const cur = Number(readJson(KEYS.schema) ?? 1) || 1
  if (!ls || cur >= SCHEMA_VERSION) return { from: cur, to: cur, added: 0 }
  let added = 0
  if (cur < 2) {
    const hist = z.array(historyEntrySchema).safeParse(readJson(KEYS.history))
    const migrated = v1ToDocs(hist.success ? hist.data : [], readJson(DRAFT_PREFIX + 'invoice'), now)
    const existing = loadDocs()
    const ids = new Set(existing.map((d) => d.id))
    const fresh = migrated.filter((d) => !ids.has(d.id))
    added = fresh.length
    if (fresh.length && !saveDocs([...existing, ...fresh])) return { from: cur, to: cur, added: 0 }
  }
  try {
    ls.setItem(KEYS.schema, JSON.stringify(SCHEMA_VERSION))
  } catch {
    return { from: cur, to: cur, added }
  }
  return { from: cur, to: SCHEMA_VERSION, added }
}
