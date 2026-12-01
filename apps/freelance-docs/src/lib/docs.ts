/**
 * 書類一覧（DocRecord）の操作: 要約の計算、作成・保存・複製・変換・状態の変更。
 * 保存は store.ts の loadDocs / saveDocs だけを通す。
 */
import { billedAmount, convertBizDoc, emptyBizDoc, filledItems, normalizeBizDoc, type BizDoc } from './bizdoc'
import { normalizeContract, type ContractInput } from './contract'
import { KIND_META, isBizKind, type BizKind, type DocKind, type DocStatus } from './docKinds'
import { emptyTerms, type TermsInput } from './freelanceTerms'
import { toNum } from './invoice'
import { DEFAULT_PATTERNS, nextNumber } from './numbering'
import { calcDueDate } from './paymentTerms'
import { addDays, todayIso } from './dates'
import { DOC_LIMIT, loadDocs, loadSettings, newId, saveDocs, type DocRecord, type Settings } from './store'

export type DocData = BizDoc | ContractInput | TermsInput

export function normalizeTerms(raw: unknown): TermsInput {
  return { ...emptyTerms(), ...(raw && typeof raw === 'object' ? (raw as Partial<TermsInput>) : {}) }
}

/** 一覧に出す要約を計算する */
export function summarize(kind: DocKind, data: unknown): Pick<DocRecord, 'number' | 'counterpart' | 'subject' | 'issueDate' | 'dueDate' | 'total'> {
  if (isBizKind(kind)) {
    const d = normalizeBizDoc(data, kind)
    const due = kind === 'invoice' ? d.paymentDueDate : kind === 'quote' ? d.validUntil : kind === 'order' ? d.deliveryDate : ''
    return {
      number: d.invoiceNumber,
      counterpart: d.buyerName,
      subject: d.subject || filledItems(d)[0]?.description || '',
      issueDate: d.issueDate,
      dueDate: due,
      total: billedAmount(d),
    }
  }
  if (kind === 'contract') {
    const c = normalizeContract(data)
    return { number: '', counterpart: c.clientName || c.contractorName, subject: c.workDescription.split('\n')[0].slice(0, 40), issueDate: c.contractDate, dueDate: c.periodEnd, total: Math.floor(toNum(c.rewardAmount)) }
  }
  const t = normalizeTerms(data)
  return { number: '', counterpart: t.clientName, subject: t.content.split('\n')[0].slice(0, 40), issueDate: t.commissionDate, dueDate: t.paymentDueDate, total: Math.floor(toNum(t.rewardAmount)) }
}

export function makeRecord(kind: DocKind, data: DocData, extra: Partial<DocRecord> = {}, now = new Date()): DocRecord {
  const iso = now.toISOString()
  return {
    id: newId(),
    kind,
    status: 'draft',
    data: data as unknown as Record<string, unknown>,
    memo: '',
    createdAt: iso,
    updatedAt: iso,
    ...summarize(kind, data),
    ...extra,
  }
}

export const patternFor = (kind: DocKind, s: Settings) => s.numbering[kind] || (kind in DEFAULT_PATTERNS ? DEFAULT_PATTERNS[kind as keyof typeof DEFAULT_PATTERNS] : '{NNN}')

/** 同じ種類の書類の番号から次の番号を出す */
export function suggestNumber(kind: DocKind, date: string, docs: DocRecord[], s: Settings, exceptId?: string): string {
  const existing = docs.filter((d) => d.kind === kind && d.id !== exceptId).map((d) => d.number)
  return nextNumber(patternFor(kind, s), date || todayIso(), existing)
}

/** 新しい書類の初期値（設定の既定値・採番・今日の日付） */
export function newBizDoc(kind: BizKind, docs: DocRecord[], s: Settings, today = todayIso()): BizDoc {
  const d = emptyBizDoc(kind, { template: s.template, color: s.color, rounding: s.rounding, paymentTerms: s.paymentTerms })
  d.issueDate = today
  if (s.autoNumber) d.invoiceNumber = suggestNumber(kind, today, docs, s)
  if (kind === 'quote' && s.quoteValidDays > 0) d.validUntil = addDays(today, s.quoteValidDays)
  if (kind === 'invoice' || kind === 'delivery') d.transactionDate = today
  if (kind === 'receipt') d.transactionDate = today
  if (kind === 'invoice' && d.paymentTerms) d.paymentDueDate = calcDueDate({ termId: d.paymentTerms, issueDate: today, transactionDate: today, shift: s.holidayShift })
  return d
}

/* ---------------- 保存 ---------------- */

export type SaveResult = { ok: true; record: DocRecord } | { ok: false; error: string }
const FULL = `書類は${DOC_LIMIT}件まで保存できます。一覧から不要な書類を削除してください。`
const FAILED = '保存できませんでした。ブラウザの保存容量が足りない可能性があります。バックアップを書き出して、不要な書類を削除してください。'

export function getDoc(id: string): DocRecord | undefined {
  return loadDocs().find((d) => d.id === id)
}

/** 書類を追加または更新する（要約と更新日時を付け直す） */
export function putDoc(rec: DocRecord, now = new Date()): SaveResult {
  const list = loadDocs()
  const i = list.findIndex((d) => d.id === rec.id)
  const next: DocRecord = { ...rec, ...summarize(rec.kind, rec.data), updatedAt: now.toISOString() }
  if (i >= 0) list[i] = next
  else {
    if (list.length >= DOC_LIMIT) return { ok: false, error: FULL }
    list.unshift(next)
  }
  return saveDocs(list) ? { ok: true, record: next } : { ok: false, error: FAILED }
}

export function deleteDocs(ids: string[]): boolean {
  const set = new Set(ids)
  return saveDocs(loadDocs().filter((d) => !set.has(d.id)))
}

export function setStatus(id: string, status: DocStatus, paidAt?: string): SaveResult {
  const rec = getDoc(id)
  if (!rec) return { ok: false, error: '書類が見つかりません。' }
  const next = { ...rec, status, paidAt: status === 'paid' ? (paidAt ?? rec.paidAt ?? todayIso()) : undefined }
  return putDoc(next)
}

/** 書類を複製する（下書きとして。番号と日付は新しくする） */
export function duplicateDoc(id: string, today = todayIso()): SaveResult {
  const docs = loadDocs()
  const src = docs.find((d) => d.id === id)
  if (!src) return { ok: false, error: '書類が見つかりません。' }
  const s = loadSettings()
  let data: DocData
  if (isBizKind(src.kind)) {
    const d = normalizeBizDoc(src.data, src.kind)
    data = { ...d, issueDate: today, invoiceNumber: s.autoNumber ? suggestNumber(src.kind, today, docs, s) : '' }
  } else if (src.kind === 'contract') data = { ...normalizeContract(src.data), contractDate: '' }
  else data = normalizeTerms(src.data)
  return putDoc(makeRecord(src.kind, data, { sourceId: src.id }))
}

/** 見積→請求などの変換。新しい書類を下書きで作る */
export function convertDoc(id: string, to: BizKind, today = todayIso()): SaveResult {
  const docs = loadDocs()
  const src = docs.find((d) => d.id === id)
  if (!src || !isBizKind(src.kind)) return { ok: false, error: '変換できる書類が見つかりません。' }
  const s = loadSettings()
  const number = s.autoNumber ? suggestNumber(to, today, docs, s) : ''
  const data = convertBizDoc(normalizeBizDoc(src.data, src.kind), to, { today, number, shift: s.holidayShift })
  return putDoc(makeRecord(to, data, { sourceId: src.id }))
}

/** 変換元をたどって、関連する書類（同じ案件）の一覧を作る */
export function relatedDocs(id: string, docs: DocRecord[]): DocRecord[] {
  const byId = new Map(docs.map((d) => [d.id, d]))
  let root = byId.get(id)
  const seen = new Set<string>()
  while (root?.sourceId && byId.has(root.sourceId) && !seen.has(root.id)) {
    seen.add(root.id)
    root = byId.get(root.sourceId)
  }
  if (!root) return []
  const out: DocRecord[] = []
  const walk = (r: DocRecord, depth: number) => {
    if (depth > 20 || out.includes(r)) return
    out.push(r)
    for (const c of docs.filter((d) => d.sourceId === r.id)) walk(c, depth + 1)
  }
  walk(root, 0)
  return out
}

export const kindLabel = (k: DocKind) => KIND_META[k].label
