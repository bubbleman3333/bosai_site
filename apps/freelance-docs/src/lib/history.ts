import { SENT_VIA, type HistoryEntry } from './store'

export const HISTORY_KIND = { terms: '取引条件明示書', invoice: '請求書' } as const

export function historyToCsvRows(list: HistoryEntry[]): string[][] {
  return [
    ['種類', '相手', '書類の日付', '金額', '送付方法', '送付日', 'メモ', '記録日時'],
    ...list.map((e) => [
      HISTORY_KIND[e.kind],
      e.counterpart,
      e.docDate,
      e.total === undefined ? '' : String(e.total),
      SENT_VIA[e.sentVia],
      e.sentAt,
      e.memo,
      e.createdAt,
    ]),
  ]
}
