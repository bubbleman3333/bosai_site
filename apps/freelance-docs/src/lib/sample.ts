/**
 * 初回ガイドの「サンプルで試す」で入れるデータ。sample: true の書類はまとめて削除できる。
 */
import { emptyBizDoc, type BizDoc } from './bizdoc'
import { emptyContract } from './contract'
import { addDays, addMonths, todayIso } from './dates'
import type { DocStatus } from './docKinds'
import { makeRecord } from './docs'
import { emptyItem } from './invoice'
import { DEFAULT_PATTERNS, formatNumber } from './numbering'
import { hasProfile, loadDocs, loadItems, loadParties, loadProfile, saveDocs, saveItems, saveParties, saveProfile, type DocRecord, type ItemPreset, type Party, type Profile } from './store'

export const SAMPLE_PROFILE: Profile = {
  name: 'やまだデザイン事務所 山田花子',
  registrationNumber: 'T7000012050002',
  address: '〒100-0001 東京都千代田区千代田1-1（サンプル）\nTEL 03-0000-0000',
  bankInfo: 'サンプル銀行 本店営業部 普通 1234567 ヤマダハナコ',
}

export const SAMPLE_PARTIES: Party[] = [
  { id: 'sample-p1', name: '株式会社サンプル商事', address: '東京都港区〇〇1-2-3', memo: 'サンプル', honorific: '御中', contact: '広報部 佐藤様', paymentTerms: 'end-1-end' },
  { id: 'sample-p2', name: '合同会社テスト', address: '大阪府大阪市〇〇4-5-6', memo: 'サンプル', honorific: '御中', contact: '', paymentTerms: '20-1-end' },
]

export const SAMPLE_ITEMS: ItemPreset[] = [
  { id: 'sample-i1', description: 'ロゴデザイン', unitPrice: '80000', unit: '式', rate: 'standard' },
  { id: 'sample-i2', description: 'Webバナー制作', unitPrice: '15000', unit: '点', rate: 'standard' },
  { id: 'sample-i3', description: '打合せ（1時間）', unitPrice: '5000', unit: '時間', rate: 'standard' },
  { id: 'sample-i4', description: '交通費（立替）', unitPrice: '1200', unit: '回', rate: 'exempt' },
]

function bizSample(kind: BizDoc['kind'], p: Partial<BizDoc>): BizDoc {
  return { ...emptyBizDoc(kind), issuerName: SAMPLE_PROFILE.name, registrationNumber: SAMPLE_PROFILE.registrationNumber, issuerAddress: SAMPLE_PROFILE.address, bankInfo: SAMPLE_PROFILE.bankInfo, ...p }
}

/** 今日を基準に、見積→請求の流れと入金済み・期日間近・期日超過の請求書を作る */
export function sampleDocs(today = todayIso()): DocRecord[] {
  const out: DocRecord[] = []
  const seqs = new Map<string, number>()
  const num = (kind: keyof typeof DEFAULT_PATTERNS, date: string) => {
    const key = `${kind}:${date.slice(0, 7)}`
    const n = (seqs.get(key) ?? 0) + 1
    seqs.set(key, n)
    return formatNumber(DEFAULT_PATTERNS[kind], date, n)
  }
  const add = (kind: BizDoc['kind'], status: DocStatus, d: BizDoc, extra: Partial<DocRecord> = {}) => {
    const r = makeRecord(kind, d, { status, sample: true, ...extra })
    out.push(r)
    return r
  }
  const items1 = [
    { ...emptyItem(), description: 'ロゴデザイン', quantity: '1', unit: '式', unitPrice: '80000' },
    { ...emptyItem(), description: '名刺デザイン', quantity: '1', unit: '式', unitPrice: '20000' },
  ]
  const qDate = addDays(today, -20)
  const q = add('quote', 'accepted', bizSample('quote', { buyerName: '株式会社サンプル商事', subject: 'ロゴ・名刺デザイン', issueDate: qDate, invoiceNumber: num('quote', qDate), validUntil: addDays(qDate, 30), items: items1 }))
  const iDate = addDays(today, -5)
  add(
    'invoice',
    'issued',
    bizSample('invoice', {
      buyerName: '株式会社サンプル商事',
      subject: 'ロゴ・名刺デザイン',
      issueDate: iDate,
      transactionDate: iDate,
      invoiceNumber: num('invoice', iDate),
      paymentDueDate: addDays(today, 4),
      paymentTerms: '',
      items: items1,
      withholding: 'on',
    }),
    { sourceId: q.id },
  )
  const lastMonth = addMonths(today, -1)
  add(
    'invoice',
    'paid',
    bizSample('invoice', {
      buyerName: '合同会社テスト',
      subject: 'Webバナー制作（3点）',
      issueDate: lastMonth,
      transactionDate: lastMonth,
      invoiceNumber: num('invoice', lastMonth),
      paymentDueDate: addDays(lastMonth, 20),
      items: [
        { ...emptyItem(), description: 'Webバナー制作', quantity: '3', unit: '点', unitPrice: '15000' },
        { ...emptyItem(), description: '打合せ用の茶菓子', quantity: '1', unit: '式', unitPrice: '1080', rate: 'reduced' },
        { ...emptyItem(), description: '交通費（立替）', quantity: '2', unit: '回', unitPrice: '1200', rate: 'exempt' },
      ],
    }),
    { paidAt: addDays(lastMonth, 18) },
  )
  const twoAgo = addMonths(today, -2)
  add(
    'invoice',
    'issued',
    bizSample('invoice', {
      buyerName: '合同会社テスト',
      subject: '打合せ・修正対応',
      issueDate: twoAgo,
      transactionDate: twoAgo,
      invoiceNumber: num('invoice', twoAgo),
      paymentDueDate: addDays(today, -3),
      items: [{ ...emptyItem(), description: '打合せ・修正対応', quantity: '6', unit: '時間', unitPrice: '5000' }],
    }),
  )
  out.push(
    makeRecord(
      'contract',
      { ...emptyContract(), clientName: '株式会社サンプル商事', contractorName: SAMPLE_PROFILE.name, contractDate: qDate, workDescription: 'ロゴ及び名刺のデザイン制作', deliverables: 'ロゴデータ（AI・PNG）、名刺デザインデータ（PDF）', rewardAmount: '100000', periodStart: qDate, periodEnd: addMonths(qDate, 3), court: '東京地方裁判所' },
      { status: 'issued', sample: true },
    ),
  )
  return out
}

/** サンプルを入れる。自分の情報が空のときだけ自分の情報も入れる。既存のデータは消さない */
export function installSample(today = todayIso()): boolean {
  const profile = loadProfile()
  const okProfile = hasProfile(profile) ? true : saveProfile({ ...SAMPLE_PROFILE, logo: profile.logo, seal: profile.seal })
  const parties = loadParties()
  const items = loadItems()
  const okParties = saveParties([...parties, ...SAMPLE_PARTIES.filter((p) => !parties.some((x) => x.id === p.id || x.name === p.name))])
  const okItems = saveItems([...items, ...SAMPLE_ITEMS.filter((p) => !items.some((x) => x.id === p.id || x.description === p.description))])
  const docs = loadDocs().filter((d) => !d.sample)
  const okDocs = saveDocs([...sampleDocs(today), ...docs])
  return okProfile && okParties && okItems && okDocs
}
