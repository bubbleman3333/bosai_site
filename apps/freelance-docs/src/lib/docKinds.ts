/** 書類の種類と、種類ごとの表示・状態・変換先 */

export const BIZ_KINDS = ['quote', 'order', 'delivery', 'invoice', 'receipt'] as const
export type BizKind = (typeof BIZ_KINDS)[number]
export const DOC_KINDS = [...BIZ_KINDS, 'contract', 'terms'] as const
export type DocKind = (typeof DOC_KINDS)[number]

export interface KindMeta {
  label: string
  /** 書面の表題 */
  title: string
  /** 書面上部の金額の見出し */
  amountLabel: string
  /** 書類の日付の名前 */
  dateLabel: string
  /** 宛先の見出し */
  partyLabel: string
  /** 一覧の短い説明 */
  summary: string
  /** 1クリックで作れる次の書類 */
  convertTo: BizKind[]
}

export const KIND_META: Record<DocKind, KindMeta> = {
  quote: {
    label: '見積書',
    title: '御見積書',
    amountLabel: '御見積金額',
    dateLabel: '見積日',
    partyLabel: '宛先',
    summary: '金額と条件を先に伝える',
    convertTo: ['invoice', 'order', 'delivery'],
  },
  order: {
    label: '発注書',
    title: '発注書',
    amountLabel: '発注金額',
    dateLabel: '発注日',
    partyLabel: '発注先',
    summary: '仕事を依頼するとき',
    convertTo: ['delivery', 'invoice'],
  },
  delivery: {
    label: '納品書',
    title: '納品書',
    amountLabel: '納品金額',
    dateLabel: '納品日',
    partyLabel: '宛先',
    summary: '納品した内容を伝える',
    convertTo: ['invoice'],
  },
  invoice: {
    label: '請求書',
    title: '請求書',
    amountLabel: 'ご請求金額',
    dateLabel: '請求日',
    partyLabel: '宛先',
    summary: '適格請求書（インボイス）に対応',
    convertTo: ['receipt', 'delivery'],
  },
  receipt: {
    label: '領収書',
    title: '領収書',
    amountLabel: '領収金額',
    dateLabel: '発行日',
    partyLabel: '宛先',
    summary: '代金を受け取った証明',
    convertTo: [],
  },
  contract: {
    label: '業務委託契約書',
    title: '業務委託契約書',
    amountLabel: '報酬',
    dateLabel: '契約日',
    partyLabel: '委託者',
    summary: '条文のひな形を組み立てる',
    convertTo: [],
  },
  terms: {
    label: '取引条件明示書',
    title: '取引条件明示書',
    amountLabel: '報酬',
    dateLabel: '委託日',
    partyLabel: '発注事業者',
    summary: 'フリーランス法3条の明示',
    convertTo: [],
  },
}

export const isBizKind = (k: string): k is BizKind => (BIZ_KINDS as readonly string[]).includes(k)
export const isDocKind = (k: string): k is DocKind => (DOC_KINDS as readonly string[]).includes(k)

export const STATUSES = ['draft', 'issued', 'paid', 'accepted', 'lost', 'void'] as const
export type DocStatus = (typeof STATUSES)[number]

const COMMON: DocStatus[] = ['draft', 'issued', 'void']

export function statusesFor(kind: DocKind): DocStatus[] {
  if (kind === 'invoice') return ['draft', 'issued', 'paid', 'void']
  if (kind === 'quote') return ['draft', 'issued', 'accepted', 'lost', 'void']
  return COMMON
}

export function statusLabel(kind: DocKind, s: DocStatus): string {
  if (kind === 'invoice') {
    if (s === 'issued') return '未入金'
    if (s === 'paid') return '入金済み'
  }
  if (kind === 'quote' && s === 'issued') return '提出済み'
  if (kind === 'contract' && s === 'issued') return '締結済み'
  return { draft: '下書き', issued: '発行済み', paid: '入金済み', accepted: '受注', lost: '失注', void: '取消' }[s]
}
